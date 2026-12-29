import { FilePick } from "@/components/FilePick";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SaveBanner } from "@/components/SaveBanner";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { Breadcrumb } from "@/components/Breadcrumb";
import { SubmitButton } from "@/components/SubmitButton";
import { DateField } from "@/components/DateField";
import { coursePermissions, getCourseRow, requireTeacherArea } from "@/lib/access";
import { uploadCapMb } from "@/lib/media";
import { all, get } from "@/lib/db";
import { getRule } from "@/lib/content";
import {
  addItemAction, addSectionAction, deleteItemAction, setUnlockRuleAction, toggleLecturePublishAction, toggleItemGateAction,
  addChapterAction, deleteChapterAction, moveChapterAction,
  renameSectionAction, moveSectionAction, deleteSectionAction,
} from "../../actions";
import { latinDigits, ar, countN, fmtDate, fmtDateTime, fmtRelative, pct } from "@/lib/format";
import { StyledSelect } from "@/components/StyledSelect";
import { SettingsSheet } from "@/components/SettingsSheet";
import {
  Play, FileText, Image as ImageIcon, Link2, ClipboardCheck, Megaphone, Plus, FolderPlus,
} from "@/components/icons";

const TYPES: [string, string][] = [
  ["video_youtube", "فيديو يوتيوب"], ["video_file", "رفع فيديو"], ["pdf", "ملف PDF"],
  ["image", "صورة"], ["link", "رابط خارجي"], ["announcement", "تعليمات/إعلان"], ["assessment", "واجب أو امتحان"],
];

const TYPE_LABEL: Record<string, string> = Object.fromEntries(TYPES);

function TypeIcon({ type }: { type: string }) {
  const size = 15;
  if (type === "video_youtube" || type === "video_file") return <Play size={size} aria-hidden />;
  if (type === "pdf") return <FileText size={size} aria-hidden />;
  if (type === "image") return <ImageIcon size={size} aria-hidden />;
  if (type === "link") return <Link2 size={size} aria-hidden />;
  if (type === "assessment") return <ClipboardCheck size={size} aria-hidden />;
  return <Megaphone size={size} aria-hidden />;
}

/** حجم الملف بالعربي: 1٫2 ميجا، 340 كيلو، الرقم ووحدته في عزل واحد عشان مايتفصلوش في السطر. */
function fileSize(bytes?: number | null) {
  if (!bytes) return "";
  const unit = (n: string, u: string) => `\u2067${n} ${u}\u2069`;
  if (bytes >= 1024 * 1024) return unit(ar((bytes / (1024 * 1024)).toFixed(1)), "ميجا");
  return unit(ar(Math.max(1, Math.round(bytes / 1024))), "كيلو");
}

/** سطر واحد بيوصف محتوى العنصر الحقيقي، من غير أي معرّف داخلي. */
function contentLine(it: any) {
  let payload: any = {};
  try { payload = JSON.parse(it.payload_json ?? "{}"); } catch { payload = {}; }
  if (it.type === "pdf" || it.type === "image" || it.type === "video_file") {
    const name = `\u2066${it.original_name ?? "ملف"}\u2069`;
    const size = fileSize(it.byte_size);
    const pages = it.type === "pdf" && it.page_count ? `${countN(it.page_count, "page")}` : "";
    return [size, name, pages].filter(Boolean).join(" · ");
  }
  if (it.type === "video_youtube") return "فيديو من يوتيوب، بيتشغّل جوّه المنصة";
  if (it.type === "link") {
    try { return new URL(payload.url).host.replace(/^www\./, ""); } catch { return "رابط خارجي"; }
  }
  if (it.type === "announcement") {
    const body = String(payload.body ?? "").trim();
    return body.length > 70 ? `${body.slice(0, 70)}…` : body || "تعليمات نصية";
  }
  if (it.type === "assessment") {
    return it.q_count ? countN(it.q_count, "question") : "لسه من غير أسئلة";
  }
  return "";
}

/** شرط الفتح في جملة قصيرة. */
function ruleSentence(rule: ReturnType<typeof getRule>) {
  if (!rule) return "";
  const parts = rule.conditions.map((c: any) => {
    if (c.type === "submission") return "بعد تسليم الواجب";
    if (c.type === "score") return `بعد ${pct(c.min_percent ?? 60)} في التقييم`;
    if (c.type === "date") return `من ${fmtDate(c.at)}`;
    return "بشرط";
  });
  return parts.join(rule.mode === "any" ? " أو " : " و ");
}

export default async function LectureEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string; add?: string; sec?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireTeacherArea(`/app/teacher/lectures/${id}`, ["teacher", "teacher_team", "admin", "academy"]);
  const lecture = get<any>(`SELECT l.*, u.course_id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ?`, id);
  if (!lecture) notFound();
  const course = getCourseRow(lecture.course_id);
  const videoCapMb = uploadCapMb("video");
  const docCapMb = uploadCapMb("doc");
  if (!course) notFound();
  if (!coursePermissions(user, course).canManage) redirect(`/app/teacher/courses/${course.id}`);
  const sections = all<any>(`SELECT * FROM lecture_sections WHERE lecture_id = ? ORDER BY position`, id);
  const items = all<any>(
    `SELECT ci.*, ma.original_name, ma.byte_size, ma.page_count,
        (SELECT COUNT(*) FROM assessment_questions q JOIN assessment_versions v ON v.id = q.version_id
           WHERE v.assessment_id = ci.assessment_id) AS q_count,
        (SELECT n.unlocks_next FROM lecture_nodes n WHERE n.lecture_id = ? AND n.content_item_id = ci.id LIMIT 1) AS gate_next
     FROM content_items ci
     LEFT JOIN media_assets ma ON ma.id = ci.media_asset_id
     WHERE ci.section_id IN (${sections.length ? sections.map(() => "?").join(",") : "''"})
     ORDER BY ci.position`,
    id, ...sections.map((s) => s.id)
  );
  const chapterRows = all<any>(
    `SELECT * FROM video_chapters WHERE content_item_id IN (
       SELECT ci.id FROM content_items ci WHERE ci.section_id IN (${sections.length ? sections.map(() => "?").join(",") : "''"})
     ) ORDER BY position, start_sec`,
    ...sections.map((s2) => s2.id)
  );
  const chaptersOf = (itemId: string) => chapterRows.filter((c) => c.content_item_id === itemId);
  const assessments = all<any>(`SELECT id, title FROM assessments WHERE course_id = ? ORDER BY created_at DESC`, course.id);
  const firstItem = get<any>(`SELECT ci.id FROM content_items ci JOIN lecture_sections ls ON ls.id = ci.section_id
    WHERE ls.lecture_id = ? ORDER BY ls.position, ci.position LIMIT 1`, lecture.id);
  const firstItemId = firstItem?.id ?? "";

  return (
    <div className="page">
      <Breadcrumb items={[{ label: "كورساتي", href: "/app/teacher/courses" }, { label: course.title, href: `/app/teacher/courses/${course.id}` }, { label: lecture.title }]} />
      <PageHead
        title={lecture.title}
        sub={`${course.title} · ${sections.length === 0 ? "من غير أقسام" : countN(sections.length, "section")}`}
        actions={
          <>
            <Link href={`/app/teacher/courses/${course.id}`} className="btn btn-outline btn-sm">الكورس</Link>
            <Link href={`/app/teacher/preview/lecture/${firstItemId ?? ""}`} className="btn btn-secondary btn-sm">معاينة كطالب</Link>
            <form action={toggleLecturePublishAction}>
              <input type="hidden" name="lectureId" value={lecture.id} />
              <SubmitButton className={lecture.is_published ? "btn btn-outline btn-sm" : "btn btn-primary btn-sm"}>
                {lecture.is_published ? "إخفاء المحاضرة" : "نشر المحاضرة"}
              </SubmitButton>
            </form>
          </>
        }
      />
      <SaveBanner saved={sp.saved} />
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="alert alert-info" style={{ marginBottom: 10 }}>
        حالة المحاضرة: <StatusBadge value={lecture.is_published ? "published" : "draft"} />، {lecture.is_published ? "ظاهرة للطلاب المشتركين." : "لا تظهر للطلاب."}
      </div>
      <div className="save-strip" style={{ marginBottom: 14 }}>
        {lecture.updated_at ? (
          <>
            <span className="save-label">آخر حفظ</span>
            <span className="save-value">{fmtRelative(lecture.updated_at)}</span>
          </>
        ) : null}
        <span className="xs muted">كل تعديل بيتحفظ لوحده، مفيش زرار حفظ.</span>
      </div>

      <div className="stack gap-16">
        {sections.map((s, si) => {
          const rule = getRule(s.unlock_rule_id);
          const sectionItems = items.filter((i) => i.section_id === s.id);
          return (
            <section key={s.id} className="card sec-folder">
              <div className="card-head sec-folder-head">
                <span className="sec-folder-ic" aria-hidden><FolderPlus size={16} /></span>
                <div className="stack gap-2 sec-folder-title">
                  <h3 style={{ fontSize: "1rem" }}>{latinDigits(s.title)}</h3>
                  <span className="xs muted">{sectionItems.length === 0 ? "من غير عناصر" : countN(sectionItems.length, "element")}</span>
                </div>
                <div className="row gap-6" style={{ alignItems: "center", flexWrap: "wrap" }}>
                  {rule ? <span className="badge badge-warn">شرط فتح: {ruleSentence(rule)}</span> : <span className="badge">مفتوح</span>}
                  <div className="el-actions">
                    <form action={moveSectionAction}>
                      <input type="hidden" name="sectionId" value={s.id} />
                      <input type="hidden" name="dir" value="up" />
                      <SubmitButton className="btn btn-ghost btn-sm" pendingText="…">▲</SubmitButton>
                    </form>
                    <form action={moveSectionAction}>
                      <input type="hidden" name="sectionId" value={s.id} />
                      <input type="hidden" name="dir" value="down" />
                      <SubmitButton className="btn btn-ghost btn-sm" pendingText="…">▼</SubmitButton>
                    </form>
                    <SettingsSheet
                      label="إعدادات القسم"
                      title={`إعدادات القسم: ${latinDigits(s.title)}`}
                      sub="التسمية، شرط الفتح، والحذف"
                    >
                        <form action={renameSectionAction} className="stack gap-6">
                          <input type="hidden" name="sectionId" value={s.id} />
                          <label className="field"><span className="label">اسم القسم</span>
                            <input className="input input-sm" name="title" defaultValue={latinDigits(s.title)} required />
                          </label>
                          <SubmitButton className="btn btn-outline btn-sm">حفظ الاسم</SubmitButton>
                        </form>
                        <form action={setUnlockRuleAction} className="stack gap-6">
                          <input type="hidden" name="scopeType" value="section" />
                          <input type="hidden" name="scopeId" value={s.id} />
                          <input type="hidden" name="courseId" value={course.id} />
                          <input type="hidden" name="lectureId" value={lecture.id} />
                          <span className="sec-title">شرط فتح القسم</span>
                          <label className="field"><span className="label">الشرط</span>
                            <StyledSelect className="select" name="ruleType" defaultValue="none">
                              <option value="none">بلا شرط</option>
                              <option value="submission">بعد تسليم واجب</option>
                              <option value="score">بعد درجة</option>
                              <option value="date">من تاريخ</option>
                            </StyledSelect>
                          </label>
                          <label className="field"><span className="label">التقييم</span>
                            <StyledSelect className="select" name="assessmentId" defaultValue="">
                              <option value="">بدون</option>
                              {assessments.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                            </StyledSelect>
                          </label>
                          <label className="field"><span className="label">أقل نسبة</span>
                            <input className="input input-sm" name="minPercent" type="number" defaultValue={60} min={0} max={100} />
                          </label>
                          <label className="field"><span className="label">التاريخ</span><DateField name="date" placeholder="اختار تاريخ" /></label>
                          <SubmitButton className="btn btn-outline btn-sm">تطبيق الشرط</SubmitButton>
                        </form>
                        <form action={deleteSectionAction} className="stack gap-6" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                          <input type="hidden" name="sectionId" value={s.id} />
                          <input type="hidden" name="force" value="1" />
                          <span className="sec-title">حذف القسم</span>
                          <span className="xs muted">
                            {sectionItems.length === 0 ? "القسم فاضي، الحذف مش هيأثر على حاجة." : `القسم فيه ${countN(sectionItems.length, "element")}، هيتحذفوا معاه ومش هيرجعوا.`}
                          </span>
                          <SubmitButton
                            className="btn btn-outline btn-sm"
                            confirm={sectionItems.length === 0 ? "حذف القسم؟" : `القسم فيه ${countN(sectionItems.length, "element")}، هيتحذفوا مع القسم. متأكد؟`}
                          >حذف القسم</SubmitButton>
                        </form>
                    </SettingsSheet>
                  </div>
                </div>
              </div>
              <div className="card-body stack gap-8">
                {sectionItems.map((it) => {
                  const itemRule = getRule(it.unlock_rule_id);
                  const meta = contentLine(it);
                  return (
                    <div key={it.id} className="el-row">
                      <span className="el-ico"><TypeIcon type={it.type} /></span>
                      <div className="el-main">
                        <span className="el-title">{it.title}</span>
                        <span className="el-meta">
                          <span className="el-type">{TYPE_LABEL[it.type] ?? "عنصر"}</span>
                          {meta ? <span className="el-dot" aria-hidden>·</span> : null}
                          {meta ? <span className="el-content">{meta}</span> : null}
                          {itemRule ? <span className="el-rule-chip">مقفول: {ruleSentence(itemRule)}</span> : null}
                        </span>
                      </div>
                      <div className="el-actions">
                        <SettingsSheet
                          label="إعدادات إضافية"
                          title={`إعدادات: ${it.title}`}
                          sub="شرط الفتح، الأجزاء، القفل، والحذف"
                        >
                            <span className="sec-title">شرط فتح العنصر</span>
                            <form action={setUnlockRuleAction} className="stack gap-6">
                              <input type="hidden" name="scopeType" value="item" />
                              <input type="hidden" name="scopeId" value={it.id} />
                              <input type="hidden" name="courseId" value={course.id} />
                              <input type="hidden" name="lectureId" value={lecture.id} />
                              <label className="field"><span className="label">الشرط</span>
                                <StyledSelect className="select" name="ruleType" defaultValue="none">
                                  <option value="none">بلا شرط</option>
                                  <option value="submission">بعد تسليم واجب</option>
                                  <option value="score">بعد درجة</option>
                                  <option value="date">من تاريخ</option>
                                </StyledSelect>
                              </label>
                              <label className="field"><span className="label">التقييم</span>
                                <StyledSelect className="select" name="assessmentId" defaultValue="">
                                  <option value="">بدون</option>
                                  {assessments.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                                </StyledSelect>
                              </label>
                              <label className="field"><span className="label">أقل نسبة</span>
                                <input className="input input-sm" name="minPercent" type="number" defaultValue={60} min={0} max={100} />
                              </label>
                              <label className="field"><span className="label">التاريخ</span><DateField name="date" placeholder="اختار تاريخ" /></label>
                              <SubmitButton className="btn btn-outline btn-sm">تطبيق الشرط</SubmitButton>
                            </form>
                            {(it.type === "video_youtube" || it.type === "video_file") ? (
                              <div className="stack gap-8" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                                <span className="sec-title">أجزاء الفيديو ({ar(chaptersOf(it.id).length)})</span>
                                {chaptersOf(it.id).length === 0 ? <span className="xs muted">مفيش أجزاء، النقط مش هتظهر على الشريط.</span> : null}
                                {chaptersOf(it.id).map((c) => (
                                  <div key={c.id} className="row gap-6" style={{ alignItems: "center" }}>
                                    <span className="small" style={{ flex: 1 }}>{c.title} · {Math.floor(Number(c.start_sec) / 60)}:{String(Number(c.start_sec) % 60).padStart(2, "0")}</span>
                                    <form action={moveChapterAction}>
                                      <input type="hidden" name="chapterId" value={c.id} />
                                      <input type="hidden" name="dir" value="up" />
                                      <SubmitButton className="btn btn-ghost btn-sm">▲</SubmitButton>
                                    </form>
                                    <form action={moveChapterAction}>
                                      <input type="hidden" name="chapterId" value={c.id} />
                                      <input type="hidden" name="dir" value="down" />
                                      <SubmitButton className="btn btn-ghost btn-sm">▼</SubmitButton>
                                    </form>
                                    <form action={deleteChapterAction}>
                                      <input type="hidden" name="chapterId" value={c.id} />
                                      <SubmitButton className="btn btn-ghost btn-sm" confirm="حذف الجزء؟">حذف</SubmitButton>
                                    </form>
                                  </div>
                                ))}
                                <form action={addChapterAction} className="row gap-6" style={{ alignItems: "end" }}>
                                  <input type="hidden" name="itemId" value={it.id} />
                                  <label className="field" style={{ flex: 2 }}><span className="label">اسم الجزء</span><input className="input input-sm" name="title" placeholder="مثال: أنواع الواو" /></label>
                                  <label className="field" style={{ flex: 1 }}><span className="label">الوقت</span><input className="input input-sm" name="start" placeholder="37:26" /></label>
                                  <SubmitButton className="btn btn-outline btn-sm">إضافة جزء</SubmitButton>
                                </form>
                              </div>
                            ) : null}
                            <form action={toggleItemGateAction} className="stack gap-6" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                              <input type="hidden" name="itemId" value={it.id} />
                              <input type="hidden" name="next" value={Number(it.gate_next ?? 0) === 1 ? "0" : "1"} />
                              <div className="row between gap-8 wrap">
                                <span className="sec-title">لازم يتعدى</span>
                                <span className={`badge ${Number(it.gate_next ?? 0) === 1 ? "badge-ok" : ""}`}>{Number(it.gate_next ?? 0) === 1 ? "مفعّل" : "مقفول"}</span>
                              </div>
                              <span className="xs muted">{Number(it.gate_next ?? 0) === 1 ? "الطالب مش هيفتح اللي بعده غير لما يخلّص ده." : "الطالب يقدر يفتح اللي بعده من غير ما يخلّص ده."}</span>
                              <SubmitButton className={`btn btn-sm ${Number(it.gate_next ?? 0) === 1 ? "btn-outline" : "btn-primary"}`}>
                                {Number(it.gate_next ?? 0) === 1 ? "شيل الشرط" : "خلّيه لازم يتعدى"}
                              </SubmitButton>
                            </form>
                            <form action={deleteItemAction} className="stack gap-6" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                              <input type="hidden" name="itemId" value={it.id} />
                              <span className="sec-title">حذف العنصر</span>
                              <span className="xs muted">بيتحذف من المحاضرة نهائي.</span>
                              <SubmitButton className="btn btn-outline btn-sm" confirm="حذف العنصر؟ مش هيرجع.">حذف العنصر</SubmitButton>
                            </form>
                        </SettingsSheet>
                      </div>
                    </div>
                  );
                })}

                <div className="add-node" id={`add-${s.id}`}>
                  <Link
                    href={`/app/teacher/lectures/${lecture.id}?add=menu&sec=${s.id}#add-${s.id}`}
                    scroll={false}
                    className={`add-node-btn${sp.add && sp.sec === s.id ? " open" : ""}`}
                  >
                    <Plus size={14} /> إضافة
                  </Link>

                  {sp.add && sp.sec === s.id ? (
                    <div className="add-node-menu">
                      {([
                        ["folder", "فولدر", "قسم جديد جوه المحاضرة", <FolderPlus key="f" size={16} />],
                        ["video", "فيديو", "رابط أو ملف فيديو", <Play key="v" size={16} />],
                        ["homework", "واجب", "تقييم بيتحل في ميعاده", <ClipboardCheck key="h" size={16} />],
                        ["exam", "امتحان", "تقييم بدرجة ونجاح", <FileText key="e" size={16} />],
                        ["file", "ملف", "PDF أو رابط خارجي", <Link2 key="l" size={16} />],
                      ] as [string, string, string, any][]).map(([key, label, hint, icon]) => (
                        <Link
                          key={key}
                          href={`/app/teacher/lectures/${lecture.id}?add=${key}&sec=${s.id}#add-${s.id}`}
                          scroll={false}
                          className={`add-node-opt${sp.add === key ? " active" : ""}`}
                        >
                          <span className="add-node-ic">{icon}</span>
                          <span className="add-node-txt"><b>{label}</b><small>{hint}</small></span>
                        </Link>
                      ))}
                      <Link href={`/app/teacher/lectures/${lecture.id}#add-${s.id}`} scroll={false} className="add-node-cancel">إلغاء</Link>
                    </div>
                  ) : null}

                  {sp.add === "folder" && sp.sec === s.id ? (
                    <form action={addSectionAction} className="add-node-form">
                      <input type="hidden" name="lectureId" value={lecture.id} />
                      <label className="field"><span className="label">اسم الفولدر</span>
                        <input className="input" name="title" placeholder="مثال: الشرح" autoFocus />
                      </label>
                      <SubmitButton className="btn btn-primary btn-sm">اعمل الفولدر</SubmitButton>
                    </form>
                  ) : null}

                  {sp.add === "video" && sp.sec === s.id ? (
                    <>
                    <form action={addItemAction} className="add-node-form">
                      <input type="hidden" name="sectionId" value={s.id} />
                      <input type="hidden" name="type" value="video_file" />
                      <label className="field"><span className="label">العنوان</span><input className="input" name="title" placeholder="اسم الفيديو" /></label>
                      <label className="field"><span className="label">ملف الفيديو</span><FilePick name="file" accept="video/mp4,video/webm" label="اختار فيديو" hint={`MP4 أو WebM، لحد ${videoCapMb} ميجابايت`} maxMb={videoCapMb} /></label>
                      <SubmitButton className="btn btn-primary btn-sm">أضف الفيديو</SubmitButton>
                    </form>
                    <form action={addItemAction} className="add-node-form" style={{ marginTop: 12 }}>
                      <input type="hidden" name="sectionId" value={s.id} />
                      <input type="hidden" name="type" value="video_youtube" />
                      <label className="field"><span className="label">أو رابط يوتيوب</span><input className="input mono" name="url" dir="ltr" placeholder="https://youtu.be/..." /></label>
                      <label className="field"><span className="label">العنوان</span><input className="input" name="title" placeholder="اسم الفيديو" /></label>
                      {Number(course?.price_cents ?? 0) > 0 ? (
                        <div className="alert alert-warn" style={{ display: "grid", gap: 6 }}>
                          <span className="small">
                            الكورس ده مدفوع. فيديو يوتيوب بيبقى قابل للتحميل والانتشار، ومش محمي زي الفيديو اللي بيترفع عندنا:
                            أي حد يقدر يشارك رابطه أو ينزّله من يوتيوب.
                          </span>
                          <label className="row gap-8 small" style={{ alignItems: "center" }}>
                            <input type="checkbox" name="yt_ack" value="1" required />
                            <span>فاهم إن الدرس ده مش محمي، ومسؤول عن اختيار يوتيوب في كورس مدفوع.</span>
                          </label>
                        </div>
                      ) : null}
                      <SubmitButton className="btn btn-outline btn-sm">أضف فيديو يوتيوب</SubmitButton>
                    </form>
                    </>
                  ) : null}

                  {(sp.add === "homework" || sp.add === "exam") && sp.sec === s.id ? (
                    <form action={addItemAction} className="add-node-form">
                      <input type="hidden" name="sectionId" value={s.id} />
                      <input type="hidden" name="type" value="assessment" />
                      <input type="hidden" name="kind" value={sp.add} />
                      <label className="field"><span className="label">اسم {sp.add === "exam" ? "الامتحان" : "الواجب"}</span>
                        <input className="input" name="title" placeholder={sp.add === "exam" ? "مثال: امتحان المحاضرة الأولى" : "مثال: واجب المحاضرة الأولى"} />
                      </label>
                      <label className="field"><span className="label">قالب الحل</span>
                        <StyledSelect className="select" name="template" defaultValue="classic">
                          <option value="classic">كلاسيكي</option><option value="compact">مختصر</option><option value="focus">تركيز</option>
                        </StyledSelect>
                      </label>
                      <SubmitButton className="btn btn-primary btn-sm">{sp.add === "exam" ? "اعمل الامتحان" : "اعمل الواجب"}</SubmitButton>
                    </form>
                  ) : null}

                  {sp.add === "file" && sp.sec === s.id ? (
                    <form action={addItemAction} className="add-node-form">
                      <input type="hidden" name="sectionId" value={s.id} />
                      <label className="field"><span className="label">نوع الملف</span>
                        <StyledSelect className="select" name="type" defaultValue="pdf">
                          <option value="pdf">ملف PDF مرفوع</option>
                          <option value="link">رابط خارجي</option>
                        </StyledSelect>
                      </label>
                      <label className="field"><span className="label">العنوان</span><input className="input" name="title" placeholder="اسم الملف" /></label>
                      <label className="field"><span className="label">الرابط (لو اخترت رابط خارجي)</span><input className="input" name="url" placeholder="https://..." /></label>
                      <label className="field"><span className="label">أو ارفع ملف</span><FilePick name="file" accept=".pdf,image/*" label="اختار ملف" hint={`PDF أو صورة، لحد ${docCapMb} ميجابايت`} maxMb={docCapMb} /></label>
                      <SubmitButton className="btn btn-primary btn-sm">أضف الملف</SubmitButton>
                    </form>
                  ) : null}
                </div>
              </div>
            </section>
          );
        })}

        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>إضافة قسم</h3>
          <form action={addSectionAction} className="row gap-6" style={{ marginTop: 8 }}>
            <input type="hidden" name="lectureId" value={lecture.id} />
            <input className="input" name="title" placeholder="مثال: 1. الشرح" />
            <SubmitButton className="btn btn-outline btn-sm">إضافة قسم</SubmitButton>
          </form>
        </section>
      </div>
    </div>
  );
}

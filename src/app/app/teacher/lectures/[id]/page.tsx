import { FilePick } from "@/components/FilePick";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { coursePermissions, getCourseRow, requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { getRule } from "@/lib/content";
import {
  addItemAction, addSectionAction, deleteItemAction, setUnlockRuleAction, toggleLecturePublishAction,
} from "../../actions";
import { countN, fmtDate } from "@/lib/format";
import { StyledSelect } from "@/components/StyledSelect";

const TYPES: [string, string][] = [
  ["video_youtube", "فيديو YouTube"], ["video_file", "رفع فيديو"], ["pdf", "ملف PDF"],
  ["image", "صورة"], ["link", "رابط خارجي"], ["announcement", "تعليمات/إعلان"], ["assessment", "واجب أو امتحان"],
];

export default async function LectureEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin", "academy"], `/app/teacher/lectures/${id}`);
  const lecture = get<any>(`SELECT l.*, u.course_id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ?`, id);
  if (!lecture) notFound();
  const course = getCourseRow(lecture.course_id);
  if (!course) notFound();
  if (!coursePermissions(user, course).canManage) redirect(`/app/teacher/courses/${course.id}`);
  const sections = all<any>(`SELECT * FROM lecture_sections WHERE lecture_id = ? ORDER BY position`, id);
  const items = all<any>(
    `SELECT * FROM content_items WHERE section_id IN (${sections.length ? sections.map(() => "?").join(",") : "''"}) ORDER BY position`,
    ...sections.map((s) => s.id)
  );
  const assessments = all<any>(`SELECT id, title FROM assessments WHERE course_id = ? ORDER BY created_at DESC`, course.id);
  const firstItem = get<any>(`SELECT ci.id FROM content_items ci JOIN lecture_sections ls ON ls.id = ci.section_id
    WHERE ls.lecture_id = ? ORDER BY ls.position, ci.position LIMIT 1`, lecture.id);
  const firstItemId = firstItem?.id ?? "";

  return (
    <div className="page">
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
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="alert alert-info" style={{ marginBottom: 14 }}>
        حالة المحاضرة: <StatusBadge value={lecture.is_published ? "published" : "draft"} /> — {lecture.is_published ? "المحاضرة ظاهرة للطلاب المشتركين." : "المحاضرة مسودة، لا تظهر للطلاب."}
      </div>

      <div className="stack gap-16">
        {sections.map((s) => {
          const rule = getRule(s.unlock_rule_id);
          return (
            <section key={s.id} className="card">
              <div className="card-head">
                <div>
                  <h3 style={{ fontSize: "1rem" }}>{s.title}</h3>
                  <span className="xs muted mono">{s.id}</span>
                </div>
                {rule ? <span className="badge badge-warn">شرط فتح: {rule.conditions.map((c) => c.type).join(", ")}</span> : <span className="badge">مفتوح</span>}
              </div>
              <div className="card-body stack gap-8">
                {items.filter((i) => i.section_id === s.id).map((it) => {
                  const itemRule = getRule(it.unlock_rule_id);
                  return (
                    <div key={it.id} className="row between gap-8 wrap" style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "8px 12px" }}>
                      <span>
                        <span className="small strong">{it.title}</span>
                        <span className="xs muted" style={{ marginInlineStart: 8 }}>{TYPES.find((t) => t[0] === it.type)?.[1] ?? it.type}</span>
                        {itemRule ? <span className="badge badge-warn" style={{ marginInlineStart: 8 }}>مقفول بشرط</span> : null}
                        <span className="xs muted mono" style={{ display: "block" }}>{it.id}</span>
                      </span>
                      <span className="row gap-6 wrap item-controls">
                        <form action={setUnlockRuleAction} className="row gap-4 rule-form">
                          <input type="hidden" name="scopeType" value="item" />
                          <input type="hidden" name="scopeId" value={it.id} />
                          <input type="hidden" name="courseId" value={course.id} />
                          <input type="hidden" name="lectureId" value={lecture.id} />
                          <StyledSelect className="select" name="ruleType" defaultValue="none" style={{ minHeight: 34, padding: "4px 8px", fontSize: ".78rem", minWidth: 120 }}>
                            <option value="none">بلا شرط</option>
                            <option value="submission">بعد تسليم</option>
                            <option value="score">بعد درجة</option>
                            <option value="date">بتاريخ</option>
                          </StyledSelect>
                          <StyledSelect className="select" name="assessmentId" defaultValue="" style={{ minHeight: 34, padding: "4px 8px", fontSize: ".78rem", maxWidth: 150 }}>
                            <option value="">التقييم…</option>
                            {assessments.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                          </StyledSelect>
                          <input className="input" name="minPercent" type="number" defaultValue={60} min={0} max={100} style={{ width: 64, minHeight: 34 }} />
                          <input className="input" name="date" type="datetime-local" style={{ minHeight: 34, fontSize: ".75rem", maxWidth: 170, minWidth: 0 }} />
                          <SubmitButton className="btn btn-ghost btn-sm">تطبيق</SubmitButton>
                        </form>
                        <form action={deleteItemAction}>
                          <input type="hidden" name="itemId" value={it.id} />
                          <SubmitButton className="btn btn-ghost btn-sm" confirm="حذف العنصر؟">حذف</SubmitButton>
                        </form>
                      </span>
                    </div>
                  );
                })}

                <form action={addItemAction} className="form-grid" style={{ background: "var(--surface-2)", padding: 12, borderRadius: 12 }}>
                  <input type="hidden" name="sectionId" value={s.id} />
                  <label className="field"><span className="label">نوع العنصر</span>
                    <StyledSelect className="select" name="type" defaultValue="video_youtube">
                      {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </StyledSelect>
                  </label>
                  <label className="field"><span className="label">العنوان</span><input className="input" name="title" required placeholder="عنوان العنصر" /></label>
                  <label className="field"><span className="label">رابط (يوتيوب/خارجي)</span><input className="input" name="url" placeholder="https://youtube.com/watch?v=..." /></label>
                  <label className="field"><span className="label">ملف (PDF/صورة/فيديو)</span><FilePick name="file" accept=".pdf,image/*,video/mp4,video/webm" label="اختار ملف" /></label>
                  <label className="field"><span className="label">نص التعليمات (للإعلان)</span><input className="input" name="body" /></label>
                  <label className="field"><span className="label">نوع التقييم (لو اخترت واجب/امتحان)</span>
                    <StyledSelect className="select" name="kind" defaultValue="homework"><option value="homework">واجب</option><option value="exam">امتحان</option><option value="practice">تدريب</option></StyledSelect>
                  </label>
                  <label className="field"><span className="label">قالب الحل</span>
                    <StyledSelect className="select" name="template" defaultValue="classic"><option value="classic">كلاسيكي</option><option value="compact">مختصر</option><option value="focus">تركيز</option></StyledSelect>
                  </label>
                  <div className="field" style={{ justifyContent: "end" }}><SubmitButton className="btn btn-primary btn-sm">إضافة العنصر</SubmitButton></div>
                </form>
              </div>
            </section>
          );
        })}

        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>إضافة قسم</h3>
          <form action={addSectionAction} className="row gap-6" style={{ marginTop: 8 }}>
            <input type="hidden" name="lectureId" value={lecture.id} />
            <input className="input" name="title" placeholder="مثال: ١. الشرح" />
            <SubmitButton className="btn btn-outline btn-sm">إضافة قسم</SubmitButton>
          </form>
        </section>
      </div>
    </div>
  );
}

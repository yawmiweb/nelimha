import { ClipboardCheck } from "@/components/icons";
import { FilePick } from "@/components/FilePick";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SaveBanner } from "@/components/SaveBanner";
import { Alert, PageHead, StatusBadge, Empty } from "@/components/ui";
import { Breadcrumb } from "@/components/Breadcrumb";
import { BackLink } from "@/components/BackLink";
import { SubmitButton } from "@/components/SubmitButton";
import { coursePermissions, getCourseRow, requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import {
  getAssessment, getVersion, parseSettings, questionPages, questionsOf, validateForPublish,
} from "@/lib/assessment";
import {
  addQuestionAction, deleteQuestionAction, mergeQuestionsAction, moveQuestionAction, newVersionAction,
  pasteQuestionsAction, publishAssessmentAction, replaceQuestionImageAction, unpublishAssessmentAction, saveAnswerKeyAction, saveAssessmentSettingsAction, splitQuestionAction, uploadAssessmentPdfAction,
  uploadAssessmentImagesAction,
} from "../../actions";
import { ar, countN, fmtDateTime, fmtRelative, formatTime, HALF_HOURS } from "@/lib/format";
import { hhmmInCairo } from "@/lib/tz";
import { parseWhen } from "@/lib/when";

/** ساعة مخزّنة → "HH:MM" بتوقيت مصر، و«من غير ساعة» لو القيمة تاريخ بس. */
function hhmmOf(v?: string | null): string {
  if (!v) return "";
  const w = parseWhen(v);
  return w?.dateOnly ? "" : hhmmInCairo(v);
}
import { StyledSelect } from "@/components/StyledSelect";
import { DateField } from "@/components/DateField";

const KEYS = [["a", "أ"], ["b", "ب"], ["c", "ج"], ["d", "د"]];

export default async function AssessmentEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string; published?: string; skipped?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireTeacherArea(`/app/teacher/assessments/${id}`, ["teacher", "teacher_team", "admin", "academy"]);
  const assessment = getAssessment(id);
  if (!assessment) notFound();
  const course = getCourseRow(assessment.course_id);
  if (!course) notFound();
  if (!coursePermissions(user, course).canExams) redirect(`/app/teacher/courses/${course.id}`);
  const version = getVersion(assessment.current_version_id);
  const settings = parseSettings(version?.settings_json);
  const questions = questionsOf(assessment.current_version_id);
  const errors = validateForPublish(assessment.current_version_id);
  const attemptsCount = get<any>(`SELECT COUNT(*) c FROM assessment_attempts WHERE assessment_id = ? AND status <> 'in_progress'`, id)?.c ?? 0;
  const totalPoints = questions.reduce((n, q) => n + q.points, 0);
  const keyed = questions.filter((q) => q.correct_key || q.requires_manual).length;

  return (
    <div className="page">
      <Breadcrumb items={[{ label: "كورساتي", href: "/app/teacher/courses" }, { label: course.title, href: `/app/teacher/courses/${course.id}` }, { label: assessment.title }]} />
      <PageHead
        title={assessment.title}
        sub={`${course.title} · نسخة ${version?.version_no ?? 1} · ${countN(questions.length, "question")} · ${countN(totalPoints, "degree")}`}
        actions={
          <>
            <BackLink fallback={`/app/teacher/courses/${course.id}`} />
            <Link href={`/app/teacher/courses/${course.id}`} className="btn btn-outline btn-sm">الكورس</Link>
            <Link href={`/app/teacher/assessments/${id}/attempts`} className="btn btn-outline btn-sm">المحاولات ({attemptsCount})</Link>
            <form action={publishAssessmentAction}>
              <input type="hidden" name="assessmentId" value={id} />
              <SubmitButton className={assessment.status === "published" ? "btn btn-soft btn-sm" : "btn btn-primary btn-sm"}>
                {assessment.status === "published" ? "تحديث النشر" : "نشر التقييم"}
              </SubmitButton>
            </form>
          </>
        }
      />
      {sp.published ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم نشر التقييم. الطلاب يمكنهم الحل الآن.</Alert></div> : null}
      <SaveBanner saved={sp.saved} />
      {sp.skipped ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="warn">
            الصفحات {sp.skipped.split(",").map((n) => `س${ar(Number(n))}`).join("، ")} طلعت فاضية ومش مقروءة عندنا، فاتخطّت ومسجّلناش أسئلة منها. جرّب تصدّر الملف من المتصفح أو الصق نصها.
          </Alert>
        </div>
      ) : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <div className="grid-kpi" style={{ marginBottom: 14 }}>
        <div className="kpi"><span className="kpi-label">الحالة</span><span className="kpi-value" style={{ fontSize: "1.1rem" }}><StatusBadge value={assessment.status} /></span></div>
        <div className="kpi"><span className="kpi-label">مفتاح الإجابة</span><span className="kpi-value" style={{ fontSize: "1.4rem" }}>{ar(keyed)} من {ar(questions.length)}</span></div>
        <div className="kpi"><span className="kpi-label">المحاولات المسلّمة</span><span className="kpi-value" style={{ fontSize: "1.4rem" }}>{ar(attemptsCount)}</span></div>
        <div className="kpi"><span className="kpi-label">تاريخ النشر</span><span className="kpi-value" style={{ fontSize: ".9rem" }}>{assessment.published_at ? fmtDateTime(assessment.published_at) : "لم يُنشر"}</span></div>
      </div>

      {errors.length > 0 ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="warn">
            <div>
              <strong>لا يمكن النشر بعد:</strong>
              <ul style={{ marginTop: 4, paddingInlineStart: 18 }}>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          </Alert>
        </div>
      ) : null}

      <div className="grid-2">
        <div className="stack gap-16">
          <section className="card card-pad">
            <h3 style={{ fontSize: "1rem" }}>مصدر الأسئلة</h3>
            <p className="xs muted" style={{ marginTop: 4 }}>ارفع الصفحات صور أو PDF: كل صورة أو صفحة تتحول لسؤال مستقل بالترتيب، وبعدها تظبط الاختيارات والإجابة الصح.</p>
            <form action={uploadAssessmentPdfAction} className="stack gap-10" style={{ marginTop: 10 }}>
              <input type="hidden" name="assessmentId" value={id} />
              <FilePick name="file" accept="application/pdf" label="اختار ملف PDF" hint="PDF لحد 6 ميجابايت" maxMb={6} />
              <div className="form-grid">
                <label className="field"><span className="label">من صفحة</span><input className="input" type="number" name="fromPage" min={1} placeholder="1" /></label>
                <label className="field"><span className="label">لحد صفحة</span><input className="input" type="number" name="toPage" min={1} placeholder="آخر الملف" /></label>
              </div>
              <span className="xs muted">اختار المدى اللي عايزه بس: الصفحات من «من» لـ«لحد» هي اللي بتدخل التقييم، والباقي مايتحولش. سيبهم فاضيين لو عايز الملف كله.</span>
              <SubmitButton className="btn btn-primary btn-sm" pendingText="جارٍ التحويل…">رفع PDF وتحويل الصفحات</SubmitButton>
            </form>
            <form action={uploadAssessmentImagesAction} className="stack gap-8" style={{ marginTop: 12 }}>
              <input type="hidden" name="assessmentId" value={id} />
              <FilePick name="files" multiple accept="image/*,application/pdf" label="اختار الصور أو ملف PDF" hint="مفيش ملف مختار" />
              <div className="row gap-8 wrap">
                <SubmitButton className="btn btn-primary btn-sm" pendingText="جارٍ تحويل الصور…">رفع الصور وتحويلها أسئلة</SubmitButton>
                <span className="xs muted">تقدر تختار عشرين صورة مرة واحدة.</span>
              </div>
            </form>
            <div className="divider" />
            <form action={addQuestionAction} className="row gap-8 wrap">
              <input type="hidden" name="assessmentId" value={id} />
              <input className="input" name="stem" placeholder="أو أضف سؤالًا نصيًا" style={{ flex: 1, minWidth: 200 }} />
              <SubmitButton className="btn btn-outline btn-sm">إضافة سؤال</SubmitButton>
            </form>
            <form action={pasteQuestionsAction} className="stack gap-8" style={{ marginTop: 12 }}>
              <input type="hidden" name="assessmentId" value={id} />
              <label className="field">
                <span className="label">أو الصق نص الامتحان كامل وإحنا نقسّمه</span>
                <textarea className="textarea" name="text" rows={6} required
                  placeholder={"1) ما هو ناتج 2 + 3؟\nأ) 4\nب) 5\nج) 6\nد) 7\n2) ..."} />
              </label>
              <div className="row gap-8 wrap">
                <SubmitButton className="btn btn-primary btn-sm" pendingText="جارٍ التقسيم…">قسّم النص لأسئلة</SubmitButton>
                <span className="xs muted">كل سؤال يبدأ برقم، وكل اختيار بحرف أ/ب/ج/د في أول السطر.</span>
              </div>
            </form>
          </section>

          <section className="stack gap-12">
            {questions.map((q, i) => {
              const pages = questionPages(q.id);
              return (
                <div key={q.id} className="card">
                  <div className="card-head q-head">
                    <span className="row gap-8">
                      <span className="badge">س{ar(i + 1)}</span>
                      <span className="xs muted q-meta">{pages.length > 0 ? `${ar(pages.length)} صفحة · ` : ""}{ar(q.points)} درجة</span>
                      {!q.correct_key && !q.requires_manual ? <span className="badge badge-danger">مفتاح ناقص</span> : null}
                    </span>
                    <span className="row gap-4 q-acts">
                      <form action={moveQuestionAction}><input type="hidden" name="assessmentId" value={id} /><input type="hidden" name="questionId" value={q.id} /><input type="hidden" name="dir" value="-1" /><SubmitButton className="btn btn-ghost btn-sm">↑</SubmitButton></form>
                      <form action={moveQuestionAction}><input type="hidden" name="assessmentId" value={id} /><input type="hidden" name="questionId" value={q.id} /><input type="hidden" name="dir" value="1" /><SubmitButton className="btn btn-ghost btn-sm">↓</SubmitButton></form>
                      {questions[i + 1] ? (
                        <form action={mergeQuestionsAction}>
                          <input type="hidden" name="assessmentId" value={id} />
                          <input type="hidden" name="keepId" value={q.id} />
                          <input type="hidden" name="mergeId" value={questions[i + 1].id} />
                          <SubmitButton className="btn btn-ghost btn-sm" confirm="دمج السؤال مع السؤال التالي؟">دمج</SubmitButton>
                        </form>
                      ) : null}
                      <form action={splitQuestionAction}><input type="hidden" name="assessmentId" value={id} /><input type="hidden" name="questionId" value={q.id} /><SubmitButton className="btn btn-ghost btn-sm">تقسيم</SubmitButton></form>
                      <form action={deleteQuestionAction}><input type="hidden" name="assessmentId" value={id} /><input type="hidden" name="questionId" value={q.id} /><SubmitButton className="btn btn-ghost btn-sm" confirm="حذف السؤال؟">حذف</SubmitButton></form>
                    </span>
                  </div>
                  <div className="card-body stack gap-10" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {pages.length ? (
                      <div className="row gap-8 wrap">
                        {pages.map((p) => (
                          <a key={p.id} href={`/api/files/${p.asset_id}`} target="_blank" rel="noreferrer" style={{ width: 110, border: "1px solid var(--line)", borderRadius: 8, overflow: "hidden", display: "block" }}>
                            <img src={`/api/files/${p.asset_id}`} alt="صفحة" style={{ width: "100%", display: "block" }} />
                          </a>
                        ))}
                      </div>
                    ) : null}
                    <div className="row gap-6 wrap">
                      {KEYS.map(([v, l]) => (
                        <span key={v} className={`opt-chip${q.correct_key === v ? " on" : ""}`}>{l}</span>
                      ))}
                      <span className="xs muted">4 اختيارات ثابتة، بتتظهر للطالب بالشكل ده.</span>
                    </div>
                    <form action={replaceQuestionImageAction} className="row gap-8 wrap" style={{ marginBottom: 8 }}>
                      <input type="hidden" name="assessmentId" value={id} />
                      <input type="hidden" name="questionId" value={q.id} />
                      <FilePick name="file" accept="image/*,application/pdf" label={pages.length ? "استبدال صورة السؤال" : "أضف صورة للسؤال"} hint="صورة أو PDF" maxMb={6} />
                      <SubmitButton className="btn btn-ghost btn-sm" pendingText="جارٍ الرفع…">حفظ الصورة</SubmitButton>
                    </form>
                    <form action={saveAnswerKeyAction} className="row gap-6 wrap" style={{ alignItems: "end" }}>
                      <input type="hidden" name="assessmentId" value={id} />
                      <input type="hidden" name="questionId" value={q.id} />
                      <label className="field"><span className="label">الإجابة الصحيحة</span>
                        <StyledSelect className="select" name="key" defaultValue={q.requires_manual ? "manual" : (q.correct_key ?? "")} style={{ minWidth: 110 }}>
                          <option value="">بدون</option>
                          {KEYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          <option value="manual">تصحيح يدوي</option>
                        </StyledSelect>
                      </label>
                      <label className="field"><span className="label">الدرجة</span><input className="input" name="points" type="number" min={0} defaultValue={q.points} style={{ width: 80 }} /></label>
                      <label className="field" style={{ flex: 1, minWidth: 180 }}><span className="label">نص السؤال (اختياري)</span><textarea className="textarea" name="stem" rows={2} defaultValue={q.stem_text ?? ""} placeholder="اكتب السؤال هنا، أو سيبه فاضي لو السؤال في الصورة" /></label>
                      <label className="field" style={{ flex: 1, minWidth: 180 }}><span className="label">شرح (اختياري)</span><input className="input" name="explanation" defaultValue={q.explanation ?? ""} /></label>
                      <SubmitButton className="btn btn-outline btn-sm">حفظ</SubmitButton>
                    </form>
                  </div>
                </div>
              );
            })}
            {questions.length === 0 ? <div className="card card-pad"><Empty icon={<ClipboardCheck size={22} />} title="مفيش أسئلة لسه" hint="ارفع PDF الأسئلة أو ضيف سؤال واحد بإيدك، وهيتحفظ هنا." /></div> : null}
          </section>
        </div>

        <div className="stack gap-16">
          <section className="card card-pad">
            <div className="row between wrap gap-8">
              <h3 style={{ fontSize: "1rem" }}>إعدادات التقييم</h3>
              <span className="save-strip">
                <span className="save-label">آخر حفظ</span>
                <span className="save-value">{version?.settings_saved_at ? fmtRelative(version.settings_saved_at) : "لسه محصلش"}</span>
              </span>
            </div>
            <p className="xs muted" style={{ marginTop: 4 }}>كل إعداد هنا بيغيّر اللي الطالب يشوفه في المحاولة الجاية على طول.</p>

            <div className="soft-panel row between wrap gap-8" style={{ marginTop: 12 }}>
              <span className="row gap-8">
                <StatusBadge value={assessment.status} />
                <span className="small">{assessment.status === "published" ? "الطلاب بيحلوه دلوقتي." : "مسودة، مش ظاهر للطلاب."}</span>
              </span>
              <form action={assessment.status === "published" ? unpublishAssessmentAction : publishAssessmentAction}>
                <input type="hidden" name="assessmentId" value={id} />
                <SubmitButton className="btn btn-outline btn-sm">
                  {assessment.status === "published" ? "إرجاعه مسودة" : "نشر التقييم"}
                </SubmitButton>
              </form>
            </div>

            <form action={saveAssessmentSettingsAction} className="form-grid-1" style={{ marginTop: 12 }}>
              <input type="hidden" name="assessmentId" value={id} />
              <div className="form-grid">
                <label className="field"><span className="label">عدد المحاولات</span><input className="input" type="number" name="attempts" min={1} max={10} defaultValue={settings.attempts_allowed} /></label>
                <label className="field"><span className="label">مدة المحاولة بالدقائق (فاضي = بلا حد)، بتتحسب في الامتحانات بس</span><input className="input" type="number" name="timeLimit" min={1} defaultValue={settings.time_limit_min ?? ""} /></label>
                <label className="field"><span className="label">توقيت ظهور النتيجة</span>
                  <StyledSelect className="select" name="showScore" defaultValue={settings.show_score}>
                    <option value="immediate">فور التسليم</option>
                    <option value="after_grading">بعد تصحيح المدرس</option>
                    <option value="scheduled">في يوم محدد</option>
                    <option value="hidden">بعد ما المدرس يعلنها</option>
                  </StyledSelect>
                </label>
                <label className="field"><span className="label">يوم ظهور النتيجة (لو اخترت «في يوم محدد»)</span>
                  <DateField name="resultDate" placeholder="اختار يوم" defaultValue={settings.result_at ?? undefined} />
                </label>
                <label className="field"><span className="label">يفتح في (اختياري)</span>
                  <DateField name="opensAt" placeholder="يوم الفتح" defaultValue={settings.opens_at ?? undefined} />
                  <select className="input" name="opensTime" defaultValue={hhmmOf(settings.opens_at)} aria-label="ساعة الفتح (اختياري)">
                    <option value="">من غير ساعة</option>
                    {HALF_HOURS.map((hhmm) => <option key={hhmm} value={hhmm}>{formatTime(hhmm)}</option>)}
                  </select>
                  <span className="xs muted">من غير تاريخ = مفتوح على طول</span>
                </label>
                <label className="field"><span className="label">آخر موعد للتسليم (اختياري)</span>
                  <DateField name="closesAt" placeholder="آخر يوم" defaultValue={settings.closes_at ?? undefined} />
                  <select className="input" name="closesTime" defaultValue={hhmmOf(settings.closes_at)} aria-label="ساعة آخر موعد (اختياري)">
                    <option value="">من غير ساعة</option>
                    {HALF_HOURS.map((hhmm) => <option key={hhmm} value={hhmm}>{formatTime(hhmm)}</option>)}
                  </select>
                  <span className="xs muted">بيظهر في تقويم الطالب كآخر موعد</span>
                </label>
              </div>
              <label className="row gap-8 soft-panel"><input className="checkbox" type="checkbox" name="showAnswers" defaultChecked={settings.show_answers} /><span className="small">إظهار التحليل للطالب (الإجابات الصحيحة والأخطاء بعد التسليم)</span></label>

              <details className="adv-box">
                <summary>إعدادات إضافية</summary>
                <div className="stack gap-10" style={{ marginTop: 10 }}>
                  <div className="form-grid">
                    <label className="field"><span className="label">نسبة النجاح</span><input className="input" type="number" name="passPercent" min={0} max={100} defaultValue={settings.pass_percent} /></label>
                    <label className="field"><span className="label">ترتيب الأسئلة</span>
                      <StyledSelect className="select" name="orderMode" defaultValue={settings.order_mode}>
                        <option value="original">زي ما رتّبتها</option>
                        <option value="random">عشوائي لكل طالب</option>
                      </StyledSelect>
                    </label>
                  </div>
                  <label className="row gap-8 soft-panel"><input className="checkbox" type="checkbox" name="allowLate" defaultChecked={settings.allow_late} /><span className="small">السماح بالتسليم بعد انتهاء المدة</span></label>
                  <label className="row gap-8 soft-panel"><input className="checkbox" type="checkbox" name="notifyParent" defaultChecked={settings.notify_parent} /><span className="small">إشعار ولي الأمر بالنتيجة</span></label>
                </div>
              </details>

              <SubmitButton className="btn btn-primary">حفظ الإعدادات</SubmitButton>
            </form>
          </section>

          <section className="card card-pad">
            <h3 style={{ fontSize: "1rem" }}>نسخة جديدة للتعديل</h3>
            <p className="xs muted" style={{ marginTop: 4 }}>إنشاء نسخة جديدة يحافظ على محاولات الطلاب القديمة على نسختها الأصلية.</p>
            <form action={newVersionAction} style={{ marginTop: 8 }}>
              <input type="hidden" name="assessmentId" value={id} />
              <SubmitButton className="btn btn-outline btn-sm" confirm="إنشاء نسخة جديدة وإرجاع التقييم لمسودة؟">إنشاء نسخة جديدة</SubmitButton>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

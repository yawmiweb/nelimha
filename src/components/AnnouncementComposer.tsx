import { DateField } from "@/components/DateField";
import { ANNOUNCEMENT_STYLES, FREQ_OPTIONS, ROLE_KEYS } from "@/lib/announcements";
import { createAnnouncementAction, toggleAnnouncementAction, deleteAnnouncementAction } from "@/app/app/announcements/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { plainGrade } from "@/lib/format";

export interface ComposerCourse { id: string; title: string }

export function AnnouncementComposer({
  ownerKind, courses = [], systems = [], grades = [], list = [],
}: {
  ownerKind: "admin" | "teacher" | "academy";
  courses?: ComposerCourse[];
  systems?: { id: string; name_ar: string }[];
  grades?: { id: string; name_ar: string }[];
  list?: any[];
}) {
  return (
    <div className="ann-page">
      <section className="ann-compose">
        <div className="ann-compose-head">
          <h2>إعلان جديد</h2>
          <p className="small muted">
            {ownerKind === "admin"
              ? "يوصل لكل المنصة أو لناس محددة، جوه التطبيق أو بره."
              : "يظهر جوه التطبيق للطلاب المسجلين في الكورسات اللي تختارها."}
          </p>
        </div>

        <form action={createAnnouncementAction} className="ann-form">
          <label className="field">
            <span className="label">العنوان</span>
            <input className="input" name="title" required maxLength={80} placeholder="رمضان كريم عليكم" />
          </label>
          <label className="field">
            <span className="label">النص</span>
            <textarea className="textarea" name="body" required maxLength={280} rows={2} placeholder="كل عام وأنتم بخير، وكل التوفيق في مذاكرتكم." />
          </label>

          <div className="ann-group">
            <span className="label">الشكل</span>
            <div className="ann-chips">
              {ANNOUNCEMENT_STYLES.map((s, i) => (
                <label key={s.key} className="ann-chip">
                  <input type="radio" name="style_key" value={s.key} defaultChecked={i === 0} />
                  <span className={`ann-swatch ann-${s.key}`} />
                  <span>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          {ownerKind === "admin" ? (
            <div className="ann-group">
              <span className="label">مكان الظهور</span>
              <div className="ann-chips">
                <label className="ann-chip"><input type="radio" name="placement" value="in" defaultChecked /><span>جوه التطبيق</span></label>
                <label className="ann-chip"><input type="radio" name="placement" value="out" /><span>بره التطبيق</span></label>
                <label className="ann-chip"><input type="radio" name="placement" value="both" /><span>الاتنين</span></label>
              </div>
            </div>
          ) : null}

          {ownerKind === "admin" ? (
            <>
              <div className="ann-group">
                <span className="label">مين يشوفه</span>
                <div className="ann-chips">
                  <label className="ann-chip"><input type="checkbox" name="audience" value="student" /><span>الطلاب</span></label>
                  <label className="ann-chip"><input type="checkbox" name="audience" value="teacher" /><span>المدرسون</span></label>
                  <label className="ann-chip"><input type="checkbox" name="audience" value="academy" /><span>الفريلانسر</span></label>
                  <label className="ann-chip"><input type="checkbox" name="audience" value="parent" /><span>أولياء الأمور</span></label>
                </div>
                <p className="xs muted">سيبها فاضية = الكل.</p>
              </div>
              <div className="ann-group">
                <span className="label">نظام وصف محددين (اختياري)</span>
                <div className="ann-chips">
                  {systems.map((s) => (
                    <label key={s.id} className="ann-chip"><input type="checkbox" name="system" value={s.id} /><span>{s.name_ar}</span></label>
                  ))}
                </div>
                <div className="ann-chips">
                  {grades.slice(0, 9).map((g) => (
                    <label key={g.id} className="ann-chip"><input type="checkbox" name="grade" value={g.id} /><span>{plainGrade(g.name_ar)}</span></label>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="ann-group">
              <span className="label">كورسات يظهر فيها</span>
              <div className="ann-chips">
                <label className="ann-chip"><input type="checkbox" name="course" value="all" defaultChecked /><span>كل كورساتي</span></label>
                {courses.map((c) => (
                  <label key={c.id} className="ann-chip"><input type="checkbox" name="course" value={c.id} /><span>{c.title}</span></label>
                ))}
              </div>
            </div>
          )}

          <div className="ann-group">
            <span className="label">عدد المرات</span>
            <div className="ann-chips">
              {FREQ_OPTIONS.map((f, i) => (
                <label key={f.key} className="ann-chip">
                  <input type="radio" name="freq_mode" value={f.key} defaultChecked={i === 0} />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
            <label className="field ann-n">
              <span className="label">لو اخترت عدد مرات: العدد</span>
              <input className="input" name="freq_n" type="number" min={1} max={20} defaultValue={2} />
            </label>
          </div>

          <div className="ann-dates">
            <div className="field"><span className="label">يبدأ</span><DateField name="starts_at" withTime placeholder="اختار بداية الإعلان" /></div>
            <div className="field"><span className="label">ينتهي</span><DateField name="ends_at" withTime placeholder="اختار نهاية الإعلان" /></div>
          </div>

          <SubmitButton className="btn btn-primary">نشر الإعلان</SubmitButton>
        </form>
      </section>

      <section className="ann-list">
        <h2>إعلاناتك</h2>
        {list.length === 0 ? <p className="small muted">مفيش إعلانات لسه.</p> : null}
        {list.map((a) => (
          <div key={a.id} className={`ann-row ${a.is_active ? "" : "is-off"}`}>
            <span className={`ann-dot ann-${a.style_key}`} />
            <span className="ann-row-text">
              <span className="strong small">{a.title}</span>
              <span className="xs muted">{a.body}</span>
            </span>
            <form action={toggleAnnouncementAction}>
              <input type="hidden" name="id" value={a.id} />
              <SubmitButton className={`btn btn-sm ${a.is_active ? "btn-outline" : "btn-soft"}`}>{a.is_active ? "إيقاف" : "تشغيل"}</SubmitButton>
            </form>
            <form action={deleteAnnouncementAction}>
              <input type="hidden" name="id" value={a.id} />
              <SubmitButton className="btn btn-sm btn-ghost">حذف</SubmitButton>
            </form>
          </div>
        ))}
      </section>
    </div>
  );
}

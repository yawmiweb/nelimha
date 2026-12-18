import { PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { all, id, nowIso, run } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DateField } from "@/components/DateField";
import { whenLabel } from "@/lib/when";

/** أحداث التقويم العام: يوم + عنوان، وبتظهر لكل المستخدمين في التقويم. */
async function addEventAction(formData: FormData) {
  "use server";
  const user = await requireRoles(["admin"], "/app/admin/events");
  const day = String(formData.get("day") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !title) {
    redirect("/app/admin/events?error=" + encodeURIComponent("اختار اليوم واكتب عنوان الحدث"));
  }
  run(`INSERT INTO platform_events (id, day, title, note, created_by, created_at) VALUES (?,?,?,?,?,?)`,
    id("evt"), day, title, note || null, user.id, nowIso());
  revalidatePath("/app/admin/events");
  revalidatePath("/app/student/calendar");
  redirect("/app/admin/events?saved=1");
}

async function removeEventAction(formData: FormData) {
  "use server";
  await requireRoles(["admin"], "/app/admin/events");
  const eventId = String(formData.get("eventId") ?? "");
  const row = all<any>(`SELECT id FROM platform_events WHERE id = ?`, eventId);
  if (row.length !== 1) redirect("/app/admin/events?error=" + encodeURIComponent("الحدث مش موجود"));
  run(`DELETE FROM platform_events WHERE id = ?`, eventId);
  revalidatePath("/app/admin/events");
  revalidatePath("/app/student/calendar");
  redirect("/app/admin/events?saved=1");
}

export default async function AdminEvents({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  await requireRoles(["admin"], "/app/admin/events");
  let events: any[] = [];
  try {
    events = all<any>(`SELECT * FROM platform_events ORDER BY day DESC LIMIT 100`);
  } catch { events = []; }

  return (
    <div className="page">
      <PageHead title="أحداث التقويم العام" sub="أي حدث تسجله هنا بينزل في تقويم كل المستخدمين — إجازات وامتحانات وأيام تعطيل" />
      {sp.saved ? <div style={{ marginBottom: 12 }}><div className="alert alert-success">تم الحفظ.</div></div> : null}
      {sp.error ? <div style={{ marginBottom: 12 }}><div className="alert alert-danger">{sp.error}</div></div> : null}

      <section className="card card-pad">
        <h3 style={{ fontSize: "1rem" }}>حدث جديد</h3>
        <form action={addEventAction} className="row gap-8 wrap" style={{ alignItems: "end", marginTop: 12 }}>
          <label className="field"><span className="label">اليوم</span><DateField name="day" placeholder="اختار يوم" /></label>
          <label className="field"><span className="label">العنوان</span><input className="input" name="title" placeholder="مثال: إجازة نصف العام" /></label>
          <label className="field" style={{ flex: 1 }}><span className="label">تفاصيل (اختياري)</span><input className="input" name="note" placeholder="ملاحظة تظهر مع الحدث" /></label>
          <SubmitButton className="btn btn-primary">إضافة</SubmitButton>
        </form>
      </section>

      <section className="card card-pad" style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: "1rem" }}>الأحداث المسجّلة</h3>
        {events.length === 0 ? <p className="xs muted">مفيش أحداث بعد.</p> : (
          <div className="stack gap-6" style={{ marginTop: 10 }}>
            {events.map((ev) => (
              <form key={ev.id} action={removeEventAction} className="soft-panel row between gap-8">
                <input type="hidden" name="eventId" value={ev.id} />
                <span className="stack gap-4">
                  <span className="small strong">{ev.title}</span>
                  <span className="xs muted">{whenLabel(ev.day)}{ev.note ? ` · ${ev.note}` : ""}</span>
                </span>
                <SubmitButton className="btn btn-ghost btn-sm" confirm={`حذف حدث «${ev.title}»؟`}>حذف</SubmitButton>
              </form>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import Link from "next/link";
import { Alert, Badge, Empty, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireRoles } from "@/lib/access";
import { countN, fmtDate } from "@/lib/format";
import { myOffers, openRequestsFor, offerOf, freelancerProfile, specialtyNames } from "@/lib/freelance";
import { createOfferAction, saveProfileAction } from "./actions";

/**
 * مساحة الفريلانسر: ملفه (نبذة + لينك أعمال)، والطلبات المفتوحة مرتبة بتخصصه
 * الأول، وعرضه على كل طلب. مفيش أرقام من عندنا — السعر بيجي منه أو من المدرس.
 */
export default async function FreelancerPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireRoles(["freelancer"], "/app/freelancer");
  const profile = freelancerProfile(user.id);
  let specialtyIds: string[] = [];
  try { specialtyIds = JSON.parse(String(profile?.specialties_json ?? "[]")); } catch { specialtyIds = []; }
  const names = specialtyNames(specialtyIds);
  const requests = openRequestsFor(specialtyIds);
  const offers = myOffers(user.id);

  return (
    <div className="page stack gap-16">
      <PageHead
        title="مساحة الفريلانسر"
        sub="الطلبات اللي المدرسين نزّلوها بتخصصك، ابعت عرضك بسعرك، وتابع شغلك من غير ما تسيب المكان."
        actions={<Link href="/app/freelancer/deals" className="btn btn-outline">اتفاقاتي</Link>}
      />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <section className="card card-pad">
        <div className="row between wrap">
          <h3 style={{ fontSize: "1rem" }}>ملفي</h3>
          {profile?.bio && profile?.portfolio_url
            ? <Badge tone="success">ملفك مكتمل</Badge>
            : <Badge tone="info">كمّل ملفك</Badge>}
        </div>
        <div className="xs muted" style={{ marginTop: 4 }}>
          {names.length ? `تخصصاتي: ${names.join(" · ")}` : "مفيش تخصصات مسجلة على حسابك."}
        </div>
        <form action={saveProfileAction} className="form-grid" style={{ marginTop: 10 }}>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            <span className="label">نبذة عنك</span>
            <input className="input" name="bio" defaultValue={profile?.bio ?? ""} placeholder="مثال: مصمم جرافيك للمدرسين، 4 سنين خبرة." />
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            <span className="label">لينك أعمالك (اختياري)</span>
            <input className="input" name="portfolioUrl" defaultValue={profile?.portfolio_url ?? ""} placeholder="https://" dir="ltr" />
            <span className="field-hint">بيظهر للمدرس بس، مش للطلاب.</span>
          </label>
          <div style={{ gridColumn: "1 / -1" }}><SubmitButton className="btn btn-soft" pendingText="…">حفظ الملف</SubmitButton></div>
        </form>
      </section>

      <section className="stack gap-12">
        <div className="row gap-8" style={{ alignItems: "baseline" }}>
          <h3 style={{ fontSize: "1rem", margin: 0 }}>طلبات مفتوحة</h3>
          <span className="xs muted">{countN(requests.length, "order")}</span>
        </div>
        {requests.length === 0 ? (
          <Empty title="مفيش طلبات مفتوحة دلوقتي" hint="أول ما مدرس ينشر طلب، هيتفتح هنا على طول." />
        ) : requests.map((r) => {
          const mine = offerOf(r.id, user.id);
          const matches = r.specialty_id && specialtyIds.includes(String(r.specialty_id));
          return (
            <div key={r.id} className="card card-pad" style={{ display: "grid", gap: 8 }}>
              <div className="row between wrap">
                <div className="row gap-8 wrap">
                  <b>{r.title}</b>
                  {matches ? <Badge tone="success">من تخصصك</Badge> : null}
                  {r.specialty_name ? <span className="badge">{r.specialty_name}</span> : null}
                </div>
                <span className="xs muted">
                  {r.budget_cents != null ? <>ميزانية المدرس: <Price cents={Number(r.budget_cents)} /></> : "السعر من عرضك"}
                  {r.deadline ? ` · مطلوب ${fmtDate(r.deadline)}` : ""}
                </span>
              </div>
              {r.body ? <p className="small" style={{ margin: 0 }}>{r.body}</p> : null}
              <span className="xs muted">{r.teacher_name ? `صاحب الطلب: ${r.teacher_name}` : ""}</span>
              {mine ? (
                <div className="row gap-8 wrap">
                  <Badge tone={mine.status === "accepted" ? "success" : mine.status === "rejected" ? "danger" : "info"}>
                    عرضك: {mine.status === "pending" ? "مستني رد" : mine.status === "accepted" ? "اتقبل" : "مش مناسب"}
                  </Badge>
                  <Price cents={Number(mine.price_cents)} />
                  {mine.days ? <span className="xs muted">{countN(Number(mine.days), "day")}</span> : null}
                </div>
              ) : (
                <form action={createOfferAction} className="row gap-8 wrap" style={{ alignItems: "flex-end" }}>
                  <input type="hidden" name="requestId" value={r.id} />
                  <label className="field" style={{ minWidth: 130 }}>
                    <span className="label">سعرك بالجنيه</span>
                    <input className="input" name="price" type="number" min={1} step={1} required placeholder="500" />
                  </label>
                  <label className="field" style={{ minWidth: 110 }}>
                    <span className="label">التسليم في (يوم)</span>
                    <input className="input" name="days" type="number" min={1} step={1} placeholder="3" />
                  </label>
                  <label className="field" style={{ flex: 1, minWidth: 180 }}>
                    <span className="label">كلمة عن عرضك (اختياري)</span>
                    <input className="input" name="note" placeholder="مثال: هعمل 3 نسخ للاختيار." />
                  </label>
                  <SubmitButton className="btn btn-primary" pendingText="…">ابعت العرض</SubmitButton>
                </form>
              )}
            </div>
          );
        })}
      </section>

      <section className="stack gap-8">
        <div className="row gap-8" style={{ alignItems: "baseline" }}>
          <h3 style={{ fontSize: "1rem", margin: 0 }}>عروضي</h3>
          <Link href="/app/freelancer/offers" className="small">كل العروض</Link>
        </div>
        {offers.length === 0 ? (
          <span className="xs muted">مفيش عروض لسه.</span>
        ) : offers.slice(0, 4).map((o: any) => (
          <div key={o.id} className="row between wrap card" style={{ padding: 10 }}>
            <span className="small">{o.request_title}</span>
            <span className="row gap-8">
              <Price cents={Number(o.price_cents)} />
              <Badge tone={o.status === "accepted" ? "success" : o.status === "rejected" ? "danger" : "info"}>
                {o.status === "pending" ? "مستني رد" : o.status === "accepted" ? "اتقبل" : "مش مناسب"}
              </Badge>
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}

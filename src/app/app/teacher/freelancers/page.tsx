import { Alert, Badge, Empty, PageHead, Price } from "@/components/ui";
import { Briefcase } from "@/components/icons";
import { SubmitButton } from "@/components/SubmitButton";
import { DateField } from "@/components/DateField";
import { FreelanceDealCard } from "@/components/FreelanceDealCard";
import { requireTeacherArea } from "@/lib/access";
import { countN, fmtDate } from "@/lib/format";
import { OFFER_STATUS, REQUEST_STATUS, allSpecialties, dealsFor, offersForRequest, requestsOfTeacher } from "@/lib/freelance";
import { acceptOfferAction, createRequestAction, dealStatusAction } from "./actions";

/**
 * الفريلانسر عند المدرس: بيطلب شغل بتخصص وميزانية اختيارية، بيوصله عروض
 * بسعر كل فريلانسر، ولما يقبل عرض بيتفتح اتفاق بيتابع حالته لحد ما يحرّر المبلغ.
 */
export default async function TeacherFreelancersPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/freelancers", ["teacher", "teacher_team"]);
  const specialties = allSpecialties();
  const requests = requestsOfTeacher(user.id);
  const deals = dealsFor("teacher_user_id", user.id);
  const dealByRequest = new Map(deals.map((d: any) => [String(d.request_id), d]));

  return (
    <div className="page stack gap-16">
      <PageHead title="الفريلانسر" sub="اطلب شغل من فريلانسر متخصص. كل عرض بيوصلك بسعره، والاتفاق بيتسجّل هنا خطوة بخطوة لحد التسليم." />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <section id="new-request" className="card card-pad">
        <h3 style={{ fontSize: "1rem" }}>طلب شغل جديد</h3>
        <form action={createRequestAction} className="form-grid" style={{ marginTop: 10 }}>
          <label className="field"><span className="label">عنوان الطلب</span><input className="input" name="title" required placeholder="مثال: 6 بوستات للكورس" /></label>
          <label className="field">
            <span className="label">التخصص</span>
            <select className="input" name="specialtyId" defaultValue="">
              <option value="">أي تخصص</option>
              {specialties.map((s: any) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">الميزانية بالجنيه (اختياري)</span>
            <input className="input" name="budget" type="number" min={0} step={1} placeholder="سيبه فاضي وخلي الفريلانسر يقترح" />
            <span className="field-hint">لو سبته فاضي، العروض هي اللي بتحدد السعر.</span>
          </label>
          <div className="field"><span className="label">محتاج الشغل امتى (اختياري)</span><DateField name="deadline" placeholder="اختار تاريخ التسليم" /></div>
          <label className="field" style={{ gridColumn: "1 / -1" }}><span className="label">تفاصيل الشغل</span><input className="input" name="body" placeholder="اكتب المطلوب بالتفصيل: المقاس، عدد القطع، ستايل العمل، وأي ملفات عندك." /></label>
          <div style={{ gridColumn: "1 / -1" }}><SubmitButton className="btn btn-primary" pendingText="…">انشر الطلب</SubmitButton></div>
        </form>
      </section>

      <section className="stack gap-12">
        <div className="row gap-8" style={{ alignItems: "baseline" }}>
          <h3 style={{ fontSize: "1rem", margin: 0 }}>طلباتي</h3>
          <span className="xs muted">{countN(requests.length, "order")}</span>
        </div>
        {requests.length === 0 ? (
          <Empty
            title="مفيش طلبات لسه"
            hint="انشر أول طلب من الفورم اللي فوق، وأول ما يوصل عرض هيتفتح هنا."
            icon={<Briefcase size={18} />}
            action={<a href="#new-request" className="btn btn-primary btn-sm">انشر طلب</a>}
          />
        ) : requests.map((r) => {
          const offers = offersForRequest(r.id);
          const deal = dealByRequest.get(r.id);
          return (
            <div key={r.id} className="card card-pad" style={{ display: "grid", gap: 10 }}>
              <div className="row between wrap">
                <div className="row gap-8 wrap">
                  <b>{r.title}</b>
                  <Badge tone={r.status === "open" ? "info" : "success"}>{REQUEST_STATUS[r.status] ?? r.status}</Badge>
                  {r.specialty_name ? <span className="badge">{r.specialty_name}</span> : null}
                </div>
                <span className="xs muted">
                  {r.budget_cents != null ? <>الميزانية: <Price cents={Number(r.budget_cents)} /></> : "الميزانية من العروض"}
                  {r.deadline ? ` · التسليم ${fmtDate(r.deadline)}` : ""}
                </span>
              </div>
              {r.body ? <p className="small" style={{ margin: 0 }}>{r.body}</p> : null}

              {deal ? (
                <FreelanceDealCard deal={deal} role="teacher" action={dealStatusAction} showTitle={false} />
              ) : offers.length === 0 ? (
                <span className="xs muted">مستني عروض. الطلب ظاهر للفريلانسرين بتخصصه.</span>
              ) : (
                <div className="stack gap-8">
                  <span className="xs muted">{countN(offers.length, "offer")}</span>
                  {offers.map((o: any) => (
                    <div key={o.id} className="card" style={{ padding: 10, display: "grid", gap: 6 }}>
                      <div className="row between wrap">
                        <b className="small">{o.freelancer_name ?? "فريلانسر"}</b>
                        <span className="row gap-8 wrap">
                          <Price cents={Number(o.price_cents)} />
                          <Badge tone={o.status === "accepted" ? "success" : o.status === "rejected" ? "danger" : "info"}>
                            {OFFER_STATUS[o.status] ?? o.status}
                          </Badge>
                        </span>
                      </div>
                      <span className="xs muted">
                        {o.days ? `التسليم في ${countN(Number(o.days), "day")}` : "مفيش مدة محددة"}
                        {o.note ? ` · ${o.note}` : ""}
                      </span>
                      {o.status === "pending" && r.status === "open" ? (
                        <form action={acceptOfferAction}>
                          <input type="hidden" name="offerId" value={o.id} />
                          <SubmitButton className="btn btn-soft" pendingText="…">اقبل العرض</SubmitButton>
                        </form>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

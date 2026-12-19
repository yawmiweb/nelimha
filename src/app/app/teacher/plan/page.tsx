import { Alert, PageHead, Price } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { teacherPlan, seedPlans } from "@/lib/plans";
import { ar } from "@/lib/format";
import { requestPlanAction } from "./actions";

type Row = { label: string; value: string; off?: boolean };
type PlanRow = {
  id: string; name_ar: string; price_cents: number; discount_pct: number;
  domain_included: number; group_limit: number; story_per_day: number;
};

const MONTHLY = ["plan_free", "plan_grow", "plan_pro"];
const YEARLY = ["plan_free", "plan_year_basic", "plan_year_pro"];
const DESC: Record<string, string> = {
  plan_free: "تجربة كاملة للمنصة، وكل حساب جديد بيبدأ بيها.",
  plan_grow: "للمدرّس اللي بدأ عدده يكبر ويحتاج توثيقًا وجروبًا.",
  plan_pro: "للمدرّس اللي بيدير أكتر من كورس ومحتاج توثيقًا وسمات وجروبات.",
  plan_year_basic: "سنة كاملة بسعر أقل من الاشتراك الشهري.",
  plan_year_pro: "سنة كاملة بكل المميزات، للمدرّس اللي عنده كورسات كتير.",
};

function pluralGroups(n: number) {
  if (n <= 0) return "لا يوجد";
  if (n === 1) return "جروب واحد";
  if (n === 2) return "جروبان";
  if (n <= 10) return `${ar(n)} جروبات`;
  return `${ar(n)} جروبًا`;
}
function pluralStory(n: number) {
  if (n <= 0) return "لا يوجد";
  if (n === 1) return "واحد في اليوم";
  if (n === 2) return "اتنين في اليوم";
  if (n <= 10) return `${ar(n)} في اليوم`;
  return `${ar(n)} في اليوم`;
}

function rowsFor(p: PlanRow, feats: Set<string>): Row[] {
  const verified = feats.has("verified_badge");
  const colors = feats.has("course_colors");
  return [
    { label: "علامة التوثيق", value: verified ? "موثّق" : "غير موثّق", off: !verified },
    { label: "حساب البروفايل", value: "موجود" },
    { label: "السمات", value: colors ? "3 سمات" : "قالب المنصة" },
    { label: "إنشاء الجروبات", value: pluralGroups(Number(p.group_limit ?? 0)), off: Number(p.group_limit ?? 0) <= 0 },
    { label: "الستوري", value: pluralStory(Number(p.story_per_day ?? 0)), off: Number(p.story_per_day ?? 0) <= 0 },
    { label: "الظهور في البحث", value: Number(p.domain_included ?? 0) === 1 ? "ظاهر" : "غير ظاهر", off: Number(p.domain_included ?? 0) !== 1 },
  ];
}

export default async function TeacherPlansPage({ searchParams }: { searchParams: Promise<{ period?: string; sent?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/plan", ["teacher"]);
  seedPlans();
  const yearly = sp.period === "yearly";
  const ids = yearly ? YEARLY : MONTHLY;
  const marks = ids.map(() => "?").join(",");
  const found = all<PlanRow>(
    `SELECT id, name_ar, price_cents, discount_pct, domain_included, group_limit, story_per_day
       FROM plans WHERE id IN (${marks}) AND is_active = 1`, ...ids
  );
  const byId = new Map(found.map((p) => [p.id, p]));
  const plans = ids.map((id) => byId.get(id)).filter((p): p is PlanRow => Boolean(p));
  const featRows = all<{ plan_id: string; feature_key: string }>(
    `SELECT plan_id, feature_key FROM plan_features WHERE is_on = 1 AND plan_id IN (${marks})`, ...ids
  );
  const featsOf = (id: string) => new Set(featRows.filter((f) => f.plan_id === id).map((f) => f.feature_key));
  const current = teacherPlan(user.id);
  const openRequest = get<{ id: string; plan_id: string }>(
    `SELECT id, plan_id FROM plan_requests WHERE teacher_user_id = ? AND status = 'open' ORDER BY created_at DESC LIMIT 1`, user.id
  );
  const featuredId = yearly ? "plan_year_pro" : "plan_pro";
  const rowLabels = rowsFor(plans[0] ?? ({ group_limit: 0, story_per_day: 0, domain_included: 0 } as PlanRow), new Set());

  return (
    <div className="page">
      <PageHead
        title="الخطط"
        sub="كل خطة تفتح لك مميزات في المنصة. المساحة والرسائل تُطلب منفصلة."
        actions={
          <div className="planx-toggle">
            {yearly ? <a href="/app/teacher/plan?period=monthly">شهري</a> : <span className="is-on">شهري</span>}
            {yearly ? <span className="is-on">سنوي</span> : <a href="/app/teacher/plan?period=yearly">سنوي</a>}
          </div>
        }
      />
      {sp.sent ? <div style={{ marginBottom: 14 }}><Alert tone="success">طلبك وصل للإدارة، وهنفعّل الخطة بعد المراجعة.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <div className="planx-grid">
        {plans.map((p) => {
          const isFree = p.id === "plan_free";
          const isCurrent = current.plan?.id === p.id && current.source === "granted";
          const rows = rowsFor(p, featsOf(p.id));
          return (
            <section className="planx" key={p.id}>
              <div className="planx-badge-slot">
                {p.id === featuredId ? <span className="planx-badge">الأكثر اختيارًا</span> : null}
              </div>
              <h3 className="planx-name">{p.name_ar}</h3>
              <div className="planx-price">
                <Price cents={p.price_cents} className="planx-amount" />
                <i>{yearly ? "سنويًا" : "شهريًا"}</i>
              </div>
              <p className="planx-desc">{DESC[p.id] ?? ""}</p>
              {isFree ? (
                <div className="planx-default">الخطة الافتراضية لكل حساب جديد</div>
              ) : isCurrent ? (
                <div className="planx-default">خطتك الحالية</div>
              ) : openRequest ? (
                <div className="planx-default is-wait">عندك طلب مفتوح للإدارة</div>
              ) : (
                <form action={requestPlanAction}>
                  <input type="hidden" name="planId" value={p.id} />
                  <SubmitButton className="btn btn-primary btn-block">اختار الخطة</SubmitButton>
                </form>
              )}
              <div className="planx-list-title">اللي فيها</div>
              <div className="planx-rows">
                {rows.map((r) => (
                  <div className="planx-row" key={r.label}>
                    <span className="planx-lbl">{r.label}</span>
                    <span className={r.off ? "planx-v is-off" : "planx-v"}>{r.value}</span>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section className="card planx-cmp">
        <div className="card-head"><h3>مقارنة الخطط</h3></div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الميزة</th>
                {plans.map((p) => <th key={p.id}>{p.name_ar}</th>)}
              </tr>
            </thead>
            <tbody>
              {rowLabels.map((r, i) => (
                <tr key={r.label}>
                  <td>{r.label}</td>
                  {plans.map((p) => {
                    const cell = rowsFor(p, featsOf(p.id))[i];
                    return <td key={p.id} className={cell.off ? "muted" : "strong"}>{cell.value}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="xs muted" style={{ padding: "0 18px 16px" }}>المساحة والرسائل مش جزء من أي خطة. بتتطلب لوحدها من صفحة «المساحة والرسائل».</p>
      </section>
    </div>
  );
}

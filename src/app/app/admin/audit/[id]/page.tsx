import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/ui";
import { actionLabel } from "@/lib/audit-labels";
import { metaLines, subjectOf } from "@/lib/audit-meta";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { fmtDateTime, moneyText } from "@/lib/format";

/**
 * تفاصيل عملية واحدة من سجل التدقيق.
 * الصفحة دي هي اللي بيوصلها زرار «الذهاب للتفاصيل»: بتقول العملية كانت إيه،
 * مين عملها، على أي عنصر، وكل اللي اتسجل فيها، بلغة مفهومة من غير أكواد خام.
 */

const KINDS: Record<string, string> = {
  user: "حساب", course: "كورس", courses: "كورس", order: "طلب", ticket: "تذكرة",
  attempt: "محاولة", payment: "دفعة", center_codes: "كود سنتر", center_code_uses: "استخدام كود سنتر",
  teacher_story: "ستوري", admin_team_members: "حساب إداري", teacher_team_members: "عضو فريق",
  assessment: "تقييم", content_item: "عنصر محتوى", lecture: "محاضرة", unit: "وحدة", plan: "خطة",
  storage_plan: "باقة مساحة", message_group: "مجموعة رسايل", wa_campaign: "حملة واتساب",
  notification: "إشعار", settings: "إعدادات", app_settings: "إعدادات النظام",
  password_reset: "استعادة كلمة مرور", enrollment: "اشتراك", subscription: "اشتراك",
  payout: "تحويل", wallet: "محفظة", asset: "ملف", book: "كتاب", books: "كتاب",
  book_orders: "طلب كتاب", category: "تصنيف", specialty: "تخصص", system: "النظام",
  forum_topics: "موضوع بالمنتدى", forum_replies: "رد بالمنتدى",
  freelance_requests: "طلب فريلانس", freelance_offers: "عرض فريلانس", freelance_deals: "اتفاق فريلانس",
  platform_expenses: "مصروف منصة", credits: "رصيد",
};

export default async function AuditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const staff = await requireAdminArea(`/app/admin/audit/${id}`, ["admin", "support"]);
  const row = all<any>(
    `SELECT a.*, u.full_name, u.is_demo FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id WHERE a.id = ?`,
    id
  )[0];
  // جلسة تجريبية: مفيش عملية على حساب حقيقي تتعرض.
  if (!row || (staff.is_demo && !row.is_demo)) notFound();

  const kindName = KINDS[row.entity_type] ?? "عنصر";
  const action = actionLabel(row.action, kindName);
  const lines = metaLines(row.meta_json);

  // اسم العنصر اللي العملية أثرت عليه، من جدوله، وأي كود/رقم بيعرّفه.
  const subject = subjectOf(row.entity_type, row.entity_id);
  const subjectName = subject.name;
  // العنوان بيتكتب مرة واحدة بس: لو المرجع هو نفسه الاسم (كود سنتر) مفيش سطر عنوان.
  const subjectTitle = subjectName;
  const subjectHref = subject.href ?? "";
  // لو العنصر ملوش اسم في أي جدول، بنعرض الكود اللي بيتعرف بيه بدل ما الخانة تفضل فاضية.
  const subjectRef = (() => {
    if (!row.entity_id) return "";
    if (row.entity_type === "center_codes") return subjectName; // الكود نفسه هو المرجع
    return String(row.entity_id).replace(/^[a-z]+_/, "").toUpperCase().slice(0, 10);
  })();

  // آخر عمليات نفس الفاعل: بتوضح السياق من غير ما تفتح السجل كله.
  const nearby = row.actor_user_id
    ? all<any>(
        `SELECT id, action, entity_type, created_at FROM audit_logs
          WHERE actor_user_id = ? AND id <> ? AND COALESCE(action,'') NOT LIKE 'auth.%'
          ORDER BY created_at DESC LIMIT 5`,
        row.actor_user_id, row.id
      )
    : [];

  return (
    <div className="page">
      <PageHead
        title={action}
        sub={`${kindName} · ${fmtDateTime(row.created_at)}`}
        actions={<Link href="/app/admin/audit" className="btn btn-outline btn-sm">رجوع للسجل</Link>}
      />

      <div className="audit-detail">
        <section className="card card-pad">
          <h3 style={{ margin: "0 0 10px", fontSize: ".95rem" }}>تفاصيل العملية</h3>
          <div className="audit-facts">
            <div className="audit-fact"><span className="audit-fact-k">الوقت</span><span className="audit-fact-v">{fmtDateTime(row.created_at)}</span></div>
            <div className="audit-fact"><span className="audit-fact-k">الفاعل</span><span className="audit-fact-v">{row.full_name ?? "النظام"}</span></div>
            <div className="audit-fact"><span className="audit-fact-k">نوع العنصر</span><span className="audit-fact-v">{kindName}</span></div>
            <div className="audit-fact">
              <span className="audit-fact-k">العنصر</span>
              <span className="audit-fact-v">{subjectRef ? `${kindName} · ${subjectRef}` : kindName}</span>
            </div>
            {subjectTitle ? (
              <div className="audit-fact">
                <span className="audit-fact-k">العنوان</span>
                <span className="audit-fact-v">{subjectTitle}</span>
              </div>
            ) : null}
            {lines.filter((l) => !(l.key === "title" && l.text === subjectName)).map((l) => (
              <div className="audit-fact" key={l.key}>
                <span className="audit-fact-k">{l.label}</span>
                <span className="audit-fact-v">{l.kind === "money" ? moneyText((l.cents ?? 0) / 100) : l.text}</span>
              </div>
            ))}
          </div>
          {lines.length === 0 ? (
            <p className="small muted" style={{ margin: "10px 0 0" }}>العملية دي متسجلة من غير تفاصيل إضافية، الوقت والفاعل والنوع بس.</p>
          ) : null}
          {subjectHref ? (
            <Link href={subjectHref} className="btn btn-outline btn-sm" style={{ marginTop: 14 }}>
              افتح {row.entity_type === "user" ? "حساب المستخدم" : "العنصر"}
            </Link>
          ) : null}
        </section>

        <aside className="stack gap-16">
          <section className="card card-pad">
            <h3 style={{ margin: "0 0 8px", fontSize: ".95rem" }}>آخر عمليات نفس الشخص</h3>
            {nearby.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>مفيش عمليات تانية ليه غير دي.</p>
            ) : (
              <div className="stack gap-8">
                {nearby.map((n) => (
                  <Link key={n.id} href={`/app/admin/audit/${n.id}`} className="audit-near">
                    <span className="strong">{actionLabel(n.action, KINDS[n.entity_type])}</span>
                    <span className="xs muted nowrap">{fmtDateTime(n.created_at)}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

import { PageHead } from "@/components/ui";
import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

/**
 * سجل التدقيق للبشر: مفيش ids ولا JSON خام على الشاشة.
 * العملية بتبان بجملة عربية، والنوع بكلمة مفهومة، والمعرف باسم الشخص،
 * والتفاصيل بجملة زي «الدور: إدارة». أي حاجة مش معروفة بتتشال بدل ما تتطبع خام.
 */
const ACTIONS: Record<string, string> = {
  "auth.login": "تسجيل دخول",
  "auth.demo_login": "دخول بحساب تجريبي",
  "auth.signup": "تسجيل حساب جديد",
  "auth.logout": "خروج",
  "auth.password_reset": "استعادة كلمة مرور",
  "user.update": "تعديل بيانات حساب",
  "course.publish": "نشر كورس",
  "course.unpublish": "إلغاء نشر كورس",
  "order.approve": "تأكيد طلب اشتراك",
  "order.reject": "رفض طلب اشتراك",
  "review.approve": "اعتماد حساب",
  "review.reject": "رفض حساب",
  "ticket.reply": "رد على تذكرة",
};
const KINDS: Record<string, string> = {
  user: "حساب", course: "كورس", order: "طلب", ticket: "تذكرة", attempt: "محاولة", payment: "دفعة",
};
const ROLE_NAMES: Record<string, string> = {
  admin: "إدارة", support: "دعم", teacher: "مدرس", student: "طالب", parent: "ولي أمر", academy: "فريلانسر", freelancer: "فريلانسر", teacher_team: "فريق مدرس",
};

function readableMeta(json: string | null | undefined) {
  if (!json) return "";
  try {
    const obj = JSON.parse(json);
    if (!obj || typeof obj !== "object") return "";
    const parts: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (v == null || v === "") continue;
      if (k === "role") parts.push(`الدور: ${ROLE_NAMES[String(v)] ?? String(v)}`);
      else if (k === "status") parts.push(`الحالة: ${String(v)}`);
      else if (k === "amount") parts.push(`المبلغ: ${String(v)}`);
      else continue;
    }
    return parts.join(" · ");
  } catch { return ""; }
}

export default async function AuditPage() {
  const staff = await requireRoles(["admin", "support"], "/app/admin/audit");
  const rows = all<any>(
    `SELECT a.*, u.full_name FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     ${staff.is_demo ? "WHERE u.is_demo = 1" : ""} ORDER BY a.created_at DESC LIMIT 200`
  );
  // أسماء أصحاب العناصر اللي اتأثرت بالعملية، عشان عمود «المعرف» يبقى اسم مش id
  const ids = Array.from(new Set(rows.map((r) => r.entity_id).filter((v: string) => typeof v === "string" && v.startsWith("usr_"))));
  const owners = new Map<string, string>();
  for (const id of ids) {
    const u = all<{ full_name: string }>(`SELECT full_name FROM users WHERE id = ?`, id)[0];
    if (u?.full_name) owners.set(id as string, u.full_name);
  }
  return (
    <div className="page">
      <PageHead title="سجل التدقيق" sub="كل عملية حساسة: من فعلها، ومتى، وعلى أي عنصر" />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>الوقت</th><th>الفاعل</th><th>العملية</th><th>النوع</th><th>على مين</th><th>تفاصيل</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const who = owners.get(r.entity_id) ?? "";
              const meta = readableMeta(r.meta_json);
              return (
                <tr key={r.id}>
                  <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(r.created_at)}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{r.full_name ?? "النظام"}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{ACTIONS[r.action] ?? (r.action || "—")}</td>
                  <td className="small muted">{KINDS[r.entity_type] ?? "—"}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{who || "—"}</td>
                  <td className="xs muted">{meta || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

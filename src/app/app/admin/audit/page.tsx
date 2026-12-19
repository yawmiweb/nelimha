import { PageHead } from "@/components/ui";
import { actionLabel } from "@/lib/audit-labels";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { countN, fmtDateTime } from "@/lib/format";

/**
 * سجل التدقيق للبشر: مفيش ids ولا JSON خام على الشاشة.
 * العملية بتبان بجملة عربية، والنوع بكلمة مفهومة، والمعرف باسم الشخص،
 * والتفاصيل بجملة زي «الدور: إدارة». أي حاجة مش معروفة بتتشال بدل ما تتطبع خام.
 */
// أي عملية مش في القايمة بتتعرض بجملة مفهومة من بادئتها بدل ما نعرض شرطة فاضية.
const PREFIXES: Record<string, string> = {
  auth: "عملية دخول", user: "عملية على حساب", course: "عملية على كورس", content: "عملية على محتوى",
  assessment: "عملية على تقييم", order: "عملية على طلب", review: "قرار مراجعة", ticket: "عملية على تذكرة",
  settings: "تعديل إعدادات", role: "صلاحيات", rating: "تقييم", catalog: "كتالوج", oneoff: "إصلاح إداري",
  verification: "قرار تحقق",
};
const KINDS: Record<string, string> = {
  user: "حساب", course: "كورس", order: "طلب", ticket: "تذكرة", attempt: "محاولة", payment: "دفعة",
  center_codes: "كود سنتر", center_code_uses: "استخدام كود سنتر", teacher_story: "ستوري",
  admin_team_members: "حساب إداري", teacher_team_members: "عضو فريق", assessment: "تقييم",
  content_item: "عنصر محتوى", lecture: "محاضرة", unit: "وحدة", plan: "خطة", storage_plan: "باقة مساحة",
  message_group: "مجموعة رسايل", wa_campaign: "حملة واتساب", notification: "إشعار", settings: "إعدادات",
  password_reset: "استعادة كلمة مرور", enrollment: "اشتراك", subscription: "اشتراك", payout: "تحويل",
  wallet: "محفظة", asset: "ملف", book: "كتاب", books: "كتاب", book_orders: "طلب كتاب", category: "تصنيف", specialty: "تخصص", system: "النظام",
};
const STATUS_NAMES: Record<string, string> = {
  requested: "طلب جديد", confirmed: "اتأكد", delivered: "اتسلّم", canceled: "اتلغى",
  active: "نشط", inactive: "موقوف", published: "منشور", draft: "مسودة",
};
const ROLE_NAMES: Record<string, string> = {
  admin: "إدارة", support: "دعم", teacher: "مدرس", student: "طالب", parent: "ولي أمر", academy: "فريلانسر", freelancer: "فريلانسر", teacher_team: "فريق مدرس",
};

function metaOf(json: string | null | undefined): any {
  if (!json) return {};
  try { const o = JSON.parse(json); return o && typeof o === "object" ? o : {}; } catch { return {}; }
}

function readableMeta(json: string | null | undefined) {
  if (!json) return "";
  try {
    const obj = JSON.parse(json);
    if (!obj || typeof obj !== "object") return "";
    const parts: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (k === "_action") continue;
      if (v == null || v === "") continue;
      if (k === "title") parts.push(String(v));
      else if (k === "role") parts.push(`الدور: ${ROLE_NAMES[String(v)] ?? String(v)}`);
      else if (k === "status") parts.push(`الحالة: ${STATUS_NAMES[String(v)] ?? String(v)}`);
      else if (k === "amount") parts.push(`المبلغ: ${String(v)}`);
      else if (k === "count") parts.push(`العدد: ${String(v)}`);
      else if (k === "seats") parts.push(`الكراسي: ${String(v)}`);
      else if (k === "kind") parts.push(`النوع: ${String(v) === "buy" ? "شراء" : "طلب"}`);
      else if (k === "active") parts.push(String(v) === "true" ? "متاح" : "موقوف");
      else continue;
    }
    return parts.join(" · ");
  } catch { return ""; }
}

export default async function AuditPage() {
  const staff = await requireAdminArea("/app/admin/audit", ["admin", "support"]);
  const rows = all<any>(
    `SELECT a.*, u.full_name FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     ${staff.is_demo ? "WHERE u.is_demo = 1" : ""} ORDER BY a.created_at DESC LIMIT 200`
  );
  // أسماء أصحاب العناصر اللي اتأثرت بالعملية، عشان عمود «المعرف» يبقى اسم مش id
  const ids = Array.from(new Set(rows.map((r) => r.entity_id).filter((v: string) => typeof v === "string" && v.length > 3)));
  const owners = new Map<string, string>();
  for (const id of ids) {
    const u = all<{ full_name: string }>(`SELECT full_name FROM users WHERE id = ?`, id)[0];
    if (u?.full_name) { owners.set(id as string, u.full_name); continue; }
    // العنصر ممكن يكون كورس أو تقييم مش مستخدم، بنجيب اسمه بدل ما الخانة تفضل فاضية.
    const c = all<{ title: string }>(`SELECT title FROM courses WHERE id = ?`, id)[0];
    if (c?.title) { owners.set(id as string, `كورس: ${c.title}`); continue; }
    const a = all<{ title: string }>(`SELECT title FROM assessments WHERE id = ?`, id)[0];
    if (a?.title) { owners.set(id as string, `تقييم: ${a.title}`); continue; }
    const v = all<{ full_name: string }>(`SELECT u.full_name FROM verification_requests vr JOIN users u ON u.id = vr.user_id WHERE vr.id = ?`, id)[0];
    if (v?.full_name) owners.set(id as string, v.full_name);
  }
  // قرارات اعتماد الحسابات: جدول approval_history كان بيتكتب ومحدش بيقراه.
  const approvals = all<any>(
    `SELECT a.*, actor.full_name AS actor_name, target.full_name AS target_name, vr.kind
       FROM approval_history a
       LEFT JOIN users actor ON actor.id = a.actor_id
       LEFT JOIN verification_requests vr ON vr.id = a.request_id
       LEFT JOIN users target ON target.id = vr.user_id
      ${staff.is_demo ? "WHERE target.is_demo = 1" : ""}
      ORDER BY a.created_at DESC LIMIT 100`
  );
  // قرارات المحتوى: تغيير مفتاح الإجابة وإعادة التصحيح، قرارات لازم تبان.
  const keyChanges = all<any>(
    `SELECT h.*, u.full_name AS actor_name, asm.title AS assessment_title
       FROM answer_key_history h
       LEFT JOIN users u ON u.id = h.actor_id
       LEFT JOIN assessment_questions q ON q.id = h.question_id
       LEFT JOIN assessment_versions v ON v.id = q.version_id
       LEFT JOIN assessments asm ON asm.id = v.assessment_id
      ORDER BY h.created_at DESC LIMIT 100`
  );
  const regrades = all<any>(
    `SELECT r.*, u.full_name AS actor_name, asm.title AS assessment_title
       FROM regrading_events r
       LEFT JOIN users u ON u.id = r.actor_id
       LEFT JOIN assessments asm ON asm.id = r.assessment_id
      ORDER BY r.created_at DESC LIMIT 100`
  );
  const DECISION: Record<string, string> = { submit: "تم الإرسال", approved: "اعتماد", rejected: "رفض", needs_info: "طلب استكمال بيانات" };
  const KIND: Record<string, string> = { student: "طالب", teacher: "مدرس", academy: "فريلانسر", freelancer: "فريلانسر" };

  return (
    <div className="page">
      <PageHead title="سجل التدقيق" sub="كل عملية حساسة: من فعلها، ومتى، وعلى أي عنصر" />
      <p className="xs muted" style={{ margin: "0 0 8px" }}>
        العمليات القديمة اللي اتسجلت من غير نوع، بتتعرض بنوع العنصر («عملية على حساب»).
      </p>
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
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{actionLabel(r.action || metaOf(r.meta_json)._action, r.entity_type)}</td>
                  <td className="small muted">{KINDS[r.entity_type] ?? "—"}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{who || "—"}</td>
                  <td className="xs muted">{meta || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3 style={{ margin: "22px 0 10px" }}>قرارات اعتماد الحسابات</h3>
      {approvals.length === 0 ? <p className="small muted">مفيش قرارات اعتماد لسه.</p> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الوقت</th><th>القرار</th><th>على مين</th><th>النوع</th><th>القرار أخذه</th><th>السبب</th></tr></thead>
            <tbody>
              {approvals.map((a) => (
                <tr key={a.id}>
                  <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(a.created_at)}</td>
                  <td className="small">{DECISION[a.action] ?? DECISION[a.request_status] ?? (a.action || a.request_status || "غير مسجّل")}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{a.target_name ?? "—"}</td>
                  <td className="small muted">{KIND[a.kind] ?? "—"}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{a.actor_name ?? "النظام"}</td>
                  <td className="xs muted">{a.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 style={{ margin: "22px 0 10px" }}>قرارات المحتوى</h3>
      {keyChanges.length === 0 && regrades.length === 0 ? <p className="small muted">مفيش قرارات محتوى لسه.</p> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الوقت</th><th>القرار</th><th>الامتحان</th><th>القرار أخذه</th><th>التفاصيل</th></tr></thead>
            <tbody>
              {keyChanges.map((h) => (
                <tr key={h.id}>
                  <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(h.created_at)}</td>
                  <td className="small">تغيير مفتاح إجابة</td>
                  <td className="small">{h.assessment_title ?? "—"}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{h.actor_name ?? "النظام"}</td>
                  <td className="xs muted">{h.reason || "—"}</td>
                </tr>
              ))}
              {regrades.map((r) => (
                <tr key={r.id}>
                  <td className="xs muted" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(r.created_at)}</td>
                  <td className="small">إعادة تصحيح</td>
                  <td className="small">{r.assessment_title ?? "—"}</td>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{r.actor_name ?? "النظام"}</td>
                  <td className="xs muted">{r.reason}{r.affected_attempts ? ` · ${countN(Number(r.affected_attempts), "attempt")}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

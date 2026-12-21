import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { Copyable } from "@/components/Copyable";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { ar, fmtDate, fmtDateTime, plainGrade } from "@/lib/format";
import { idOf } from "@/lib/account-id";
import { reviewVerificationAction } from "../../actions";

/**
 * ملف المتقدم الكامل: كل اللي اتقدم بيه في مكان واحد، بيانات الحساب،
 * بياناته الدراسية أو المهنية، مرفقاته، وتاريخ طلبه وقراره.
 * القرار بيتاخد من هنا بنفس الأكشن المستخدم في القايمة.
 */
const KIND_AR: Record<string, string> = { student: "طالب", teacher: "مدرس", parent: "ولي أمر", freelancer: "فريلانسر", academy: "أكاديمية" };
const PAYLOAD_AR: Record<string, string> = {
  grade: "الصف", branch: "الشعبة", governorate: "المحافظة", system: "النظام الدراسي",
  specialty: "التخصص", years: "سنين الخبرة", specialties: "التخصصات", specialty_other: "تخصص آخر",
  country: "الدولة", name: "الاسم",
};

function payloadRows(payload: string | null, lookups: Record<string, string>) {
  if (!payload) return [] as [string, string][];
  let raw: Record<string, unknown> = {};
  try { raw = JSON.parse(payload); } catch { return []; }
  return Object.entries(raw)
    .filter(([, v]) => v !== null && v !== undefined && String(v) !== "")
    .map(([k, v]) => {
      const label = PAYLOAD_AR[k] ?? k;
      const value = lookups[String(v)] ?? (Array.isArray(v) ? v.join(" · ") : String(v));
      return [label, value] as [string, string];
    });
}

export default async function ApplicantFile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdminArea(`/app/admin/queue/${id}`, ["admin"]);
  const request = get<any>(`SELECT * FROM verification_requests WHERE id = ?`, id);
  if (!request) notFound();
  const user = get<any>(`SELECT * FROM users WHERE id = ?`, request.user_id);
  if (!user) notFound();
  // جلسة تجريبية: الحسابات التجريبية بس.
  if (admin.is_demo && !user.is_demo) notFound();

  const roles = all<any>(`SELECT role, scope_type, scope_id FROM user_roles WHERE user_id = ?`, user.id);
  const student = get<any>(
    `SELECT sp.*, g.name_ar AS grade_name, b.name_ar AS branch_name, s.name_ar AS system_name
       FROM student_profiles sp LEFT JOIN grade_levels g ON g.id = sp.grade_level_id
       LEFT JOIN branches b ON b.id = sp.branch_id LEFT JOIN education_systems s ON s.id = sp.education_system_id
      WHERE sp.user_id = ?`, user.id
  );
  const teacher = get<any>(`SELECT * FROM teacher_profiles WHERE user_id = ?`, user.id);
  const freelancer = get<any>(`SELECT * FROM freelancer_profiles WHERE user_id = ?`, user.id);
  const history = all<any>(
    `SELECT a.*, u.full_name AS actor_name FROM approval_history a LEFT JOIN users u ON u.id = a.actor_id
      WHERE a.request_id = ? ORDER BY a.created_at`, id
  );
  const auditRows = all<any>(
    `SELECT action, entity_type, created_at FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 12`, user.id
  );
  const doc = request.document_asset_id
    ? get<any>(`SELECT id, mime, byte_size, original_name FROM media_assets WHERE id = ?`, request.document_asset_id)
    : null;
  const lookups: Record<string, string> = {};
  for (const row of all<any>(`SELECT id, name_ar FROM grade_levels`)) lookups[row.id] = plainGrade(row.name_ar);
  for (const row of all<any>(`SELECT id, name_ar FROM branches`)) lookups[row.id] = row.name_ar;
  for (const row of all<any>(`SELECT id, name_ar FROM education_systems`)) lookups[row.id] = row.name_ar;
  for (const row of all<any>(`SELECT id, name_ar FROM freelancer_specialties`)) lookups[row.id] = row.name_ar;
  /**
   * حقل واحد لكل بيان: بنبدأ بالقيم الحالية من ملف الحساب (الأدق)، وبعدها نضيف
   * اللي في الطلب اللي لسه مش موجود. لو نفس البيان جه من الاتنين بيتعرض مرة
   * واحدة، ومكتوب جانبه مصدره. العدّاد بيعد الصفوف اللي على الشاشة بالظبط.
   */
  const fields: { label: string; value: string; source: string }[] = [];
  const seen = new Set<string>();
  const push = (label: string, value: unknown, source: string) => {
    const text = value === null || value === undefined ? "" : String(value).trim();
    if (!text || seen.has(label)) return;
    seen.add(label);
    fields.push({ label, value: text, source });
  };
  if (student) {
    push("الصف", student.grade_name ? plainGrade(student.grade_name) : "", "ملف الحساب");
    push("النظام الدراسي", student.system_name, "ملف الحساب");
    push("الشعبة", student.branch_name, "ملف الحساب");
    push("رقم ولي الأمر", student.guardian_phone, "ملف الحساب");
  }
  if (teacher) {
    push("الاسم الظاهر", teacher.display_name, "ملف الحساب");
    push("التخصص", teacher.specialty, "ملف الحساب");
    push("سنين الخبرة", teacher.years_experience ? `${ar(teacher.years_experience)} سنة` : "", "ملف الحساب");
    push("المحافظة", teacher.governorate, "ملف الحساب");
  }
  if (freelancer) push("تخصصات الفريلانسر", freelancer.specialties_json, "ملف الحساب");
  for (const [label, value] of payloadRows(request.payload_json, lookups)) push(label, value, "الطلب");

  return (
    <div className="page stack gap-16">
      <PageHead
        title={`ملف ${user.full_name}`}
        sub={`${KIND_AR[request.kind] ?? request.kind} · ${fmtDateTime(request.created_at)}`}
        actions={<Link href="/app/admin/queue" className="btn btn-outline btn-sm">رجوع للقايمة</Link>}
      />

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>بيانات الحساب</h3><StatusBadge value={request.status} /></div>
          <div className="card-body stack gap-8">
            <div className="kv-row"><span className="small muted">الاسم</span><span className="small strong">{user.full_name}</span></div>
            <div className="kv-row"><span className="small muted">كود المستخدم</span><Copyable value={idOf(user)} label="كود المستخدم" /></div>
            <div className="kv-row"><span className="small muted">الموبايل</span>{user.phone ? <Copyable value={user.phone} label="رقم الموبايل" /> : <span className="small muted">غير محدد</span>}</div>
            <div className="kv-row"><span className="small muted">البريد</span>{user.email ? <Copyable value={user.email} label="البريد" /> : <span className="small muted">غير محدد</span>}</div>
            <div className="kv-row"><span className="small muted">حالة الحساب</span><StatusBadge value={user.status} /></div>
            <div className="kv-row"><span className="small muted">الأدوار</span><span className="small">{roles.map((r) => KIND_AR[r.role] ?? r.role).join(" · ") || "مفيش"}</span></div>
            <div className="kv-row"><span className="small muted">اتسجل في</span><span className="small">{fmtDate(user.created_at)}</span></div>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h3>البيانات اللي اتقدمت</h3><span className="xs muted">{fields.length ? `${ar(fields.length)} حقل` : "مفيش"}</span></div>
          <div className="card-body stack gap-8">
            {fields.length === 0 ? <span className="small muted">مفيش بيانات إضافية في الطلب.</span> : fields.map((f) => (
              <div key={f.label} className="kv-row">
                <span className="small muted">{f.label}</span>
                <span className="row gap-6" style={{ alignItems: "center" }}>
                  <span className="small">{f.value}</span>
                  <span className="xs muted">· {f.source}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h3>المرفقات</h3></div>
        <div className="card-body stack gap-8">
          {doc ? (
            <div className="soft-panel row between wrap gap-8" style={{ alignItems: "center", padding: "10px 12px" }}>
              <span className="stack gap-2">
                <span className="small strong">مستند الهوية</span>
                <span className="xs muted">{doc.original_name ?? doc.mime} · {ar(Math.max(1, Math.round(Number(doc.byte_size ?? 0) / 1024)))} كيلوبايت</span>
              </span>
              <a className="btn btn-outline btn-sm" href={`/api/files/${doc.id}`} target="_blank" rel="noopener">افتح المستند</a>
            </div>
          ) : <span className="small muted">مفيش مستند هوية مرفوع مع الطلب.</span>}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3>القرار</h3><span className="xs muted">{request.decided_at ? `اتقرر ${fmtDateTime(request.decided_at)}` : "لسه معلّق"}</span></div>
        <div className="card-body stack gap-10">
          {request.decision_note ? <Alert tone="info">ملاحظة القرار: {request.decision_note}</Alert> : null}
          <form action={reviewVerificationAction} className="stack gap-10">
            <input type="hidden" name="requestId" value={request.id} />
            <label className="field">
              <span className="label">ملاحظة / سبب</span>
              <input className="input" name="note" placeholder="سبب القرار (يظهر للمستخدم)" defaultValue={request.decision_note ?? ""} />
            </label>
            <div className="trio">
              <button type="submit" name="decision" value="approved" className="btn btn-primary btn-sm">قبول</button>
              <button type="submit" name="decision" value="needs_info" className="btn btn-outline btn-sm">استكمال</button>
              <button type="submit" name="decision" value="rejected" className="btn btn-outline btn-sm">رفض</button>
            </div>
          </form>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3>تاريخ الطلب</h3><span className="xs muted">{ar(history.length)} حركة</span></div>
        <div className="card-body stack gap-8">
          {history.length === 0 ? <span className="small muted">مفيش حركات مسجلة.</span> : history.map((h) => (
            <div key={h.id} className="soft-panel row between wrap gap-8" style={{ padding: "8px 12px" }}>
              <span className="stack gap-2">
                <span className="small strong">{h.action === "submit" ? "تقديم الطلب" : h.action === "approved" ? "قبول" : h.action === "rejected" ? "رفض" : h.action === "needs_info" ? "طلب استكمال" : h.action}</span>
                <span className="xs muted">{h.note ?? "غير محدد"} · {h.actor_name ?? "المستخدم"}</span>
              </span>
              <span className="xs muted">{fmtDateTime(h.created_at)}</span>
            </div>
          ))}
          {auditRows.length ? (
            <details>
              <summary className="btn btn-outline btn-sm" style={{ display: "inline-flex", listStyle: "none" }}>آخر حركات الحساب في السجل</summary>
              <div className="stack gap-4" style={{ marginTop: 8 }}>
                {auditRows.map((a, i) => (
                  <span key={i} className="xs muted">{fmtDateTime(a.created_at)} · {a.action} · {a.entity_type ?? ""}</span>
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </section>
    </div>
  );
}

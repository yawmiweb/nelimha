import Link from "next/link";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/ui";
import { ScrollText, ShieldCheck } from "@/components/icons";
import { actionLabel } from "@/lib/audit-labels";
import { metaSummary, subjectOf } from "@/lib/audit-meta";
import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { countN, fmtDateTime, num } from "@/lib/format";

/**
 * سجل التدقيق للبشر: مفيش ids ولا JSON خام على الشاشة.
 * العملية بتبان بجملة عربية، والنوع بكلمة مفهومة، والمعرف باسم الشخص.
 * كل سطر ليه «الذهاب للتفاصيل» بتفتح العملية لوحدها بكل اللي اتسجل فيها.
 */

// أسماء أنواع العناصر: أي نوع مش هنا بيتشال من الفلتر بدل ما يظهر خام.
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

// الافتراضي: العمليات اللي محتاجة تتبص. الدخول والخروج بيتعرضوا بفلتر لوحده
// لأنهم بيغرقوا السجل (كل دخول بيتسجل).
const SCOPES: Record<string, { label: string; where: string }> = {
  ops: { label: "العمليات", where: "COALESCE(a.action,'') NOT LIKE 'auth.%'" },
  logins: { label: "الدخول والخروج", where: "COALESCE(a.action,'') LIKE 'auth.%'" },
  all: { label: "كل حاجة", where: "1=1" },
  books: { label: "الكتب وطلباتها", where: "a.entity_type IN ('books','book_orders')" },
};

const DECISION: Record<string, string> = { submit: "تم الإرسال", approved: "اعتماد", rejected: "رفض", needs_info: "طلب استكمال بيانات" };
const ACCOUNT_KIND: Record<string, string> = { student: "طالب", teacher: "مدرس", academy: "فريلانسر", freelancer: "فريلانسر" };

const PER_PAGE = 20;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string; scope?: string; type?: string; page?: string }> }) {
  const sp = await searchParams;
  // سجل التدقيق للأدمن الكامل بس: دور الدعم كان بيوصله لوحده وسط باقي صفحات الإدارة المقفولة عليه.
  const staff = await requireAdminArea("/app/admin/audit", ["admin"]);
  const scopeKey = sp.scope && SCOPES[sp.scope] ? sp.scope : "ops";
  const typeKey = sp.type && KINDS[sp.type] ? sp.type : "";
  const q = sp.q?.trim() ?? "";

  const where: string[] = [SCOPES[scopeKey].where];
  const params: any[] = [];
  if (staff.is_demo) where.push("u.is_demo = 1");
  if (typeKey) { where.push("a.entity_type = ?"); params.push(typeKey); }
  if (q) { where.push("(u.full_name LIKE ? OR a.action LIKE ?)"); params.push(`%${q}%`, `%${q}%`); }
  const whereSql = `WHERE ${where.join(" AND ")}`;

  const pageNo = Math.max(1, Number(sp.page ?? 1) || 1);
  const rows = all<any>(
    `SELECT a.*, u.full_name FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     ${whereSql} ORDER BY a.created_at DESC LIMIT ${PER_PAGE} OFFSET ${(pageNo - 1) * PER_PAGE}`,
    ...params
  );
  const total = all<{ n: number }>(
    `SELECT count(*) AS n FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id ${whereSql}`,
    ...params
  )[0]?.n ?? 0;
  // أنواع العناصر الموجودة فعلاً في النطاق الحالي، عشان الفلتر ما يعرضش نوع فاضي.
  const typeRows = all<{ entity_type: string; n: number }>(
    `SELECT a.entity_type, count(*) AS n FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     ${whereSql} GROUP BY a.entity_type ORDER BY n DESC`,
    ...params
  ).filter((t) => KINDS[t.entity_type]);

  // اسم العنصر اللي العملية أثرت عليه في كل سطر (كود سنتر، كتاب، حساب...)،
  // عشان العمود يقول الحاجة نفسها مش نوعها بس.
  const subjects = new Map<string, string>();
  for (const r of rows) {
    if (!r.entity_id || subjects.has(r.entity_id)) continue;
    subjects.set(r.entity_id, subjectOf(r.entity_type, r.entity_id).name);
  }

  // قرارات اعتماد الحسابات وقرارات المحتوى: كانت بتتكتب ومحدش بيقراها.
  const approvals = all<any>(
    `SELECT a.*, actor.full_name AS actor_name, target.full_name AS target_name, vr.kind
       FROM approval_history a
       LEFT JOIN users actor ON actor.id = a.actor_id
       LEFT JOIN verification_requests vr ON vr.id = a.request_id
       LEFT JOIN users target ON target.id = vr.user_id
      ${staff.is_demo ? "WHERE target.is_demo = 1" : ""}
      ORDER BY a.created_at DESC LIMIT 30`
  );
  const keyChanges = all<any>(
    `SELECT h.*, u.full_name AS actor_name, asm.title AS assessment_title
       FROM answer_key_history h
       LEFT JOIN users u ON u.id = h.actor_id
       LEFT JOIN assessment_questions q ON q.id = h.question_id
       LEFT JOIN assessment_versions v ON v.id = q.version_id
       LEFT JOIN assessments asm ON asm.id = v.assessment_id
      ORDER BY h.created_at DESC LIMIT 30`
  );

  // ملخص النشاط: نفس الفلتر المطبّق على الجدول، أرقام من الداتابيز مش من الصفحة.
  const summary = all<{ ops: number; actors: number; order_changes: number }>(
    `SELECT count(*) AS ops,
            count(DISTINCT a.actor_user_id) AS actors,
            sum(CASE WHEN a.entity_type IN ('book_orders','order','orders') THEN 1 ELSE 0 END) AS order_changes
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id ${whereSql}`,
    ...params
  )[0];

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { scope: scopeKey, type: typeKey, q, page: pageNo > 1 ? String(pageNo) : undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/app/admin/audit?${s}` : "/app/admin/audit";
  };

  // صفحة أكبر من آخر صفحة: نرجّعه لآخر صفحة بدل ما يشوف صفحة فاضية وأرقام متضاربة.
  if (pageNo > pages) redirect(qs({ page: String(pages) }));

  return (
    <div className="page">
      <PageHead title="سجل التدقيق" sub="كل عملية حساسة: مين عملها، إمتى، وعلى أي عنصر" />

      <div className="grid-3" style={{ marginBottom: 14 }}>
        <div className="stat-card"><span className="stat-num">{num(summary?.ops ?? 0)}</span><span className="stat-lbl">عملية في السجل</span></div>
        <div className="stat-card"><span className="stat-num">{num(summary?.actors ?? 0)}</span><span className="stat-lbl">شخص نفّذ عمليات</span></div>
        <div className="stat-card"><span className="stat-num">{num(summary?.order_changes ?? 0)}</span><span className="stat-lbl">طلب اتغيّرت حالته</span></div>
      </div>

      <div className="audit-bar">
        <div className="chips">
          {Object.entries(SCOPES).map(([k, v]) => (
            <Link key={k} href={qs({ scope: k, type: undefined })} className={`chip${scopeKey === k ? " active" : ""}`}>{v.label}</Link>
          ))}
        </div>
        <form className="audit-search" action="/app/admin/audit">
          <input type="hidden" name="scope" value={scopeKey} />
          {typeKey ? <input type="hidden" name="type" value={typeKey} /> : null}
          <input className="input input-sm" name="q" defaultValue={q} placeholder="ابحث باسم الشخص" />
          <button className="btn btn-outline btn-sm" type="submit">بحث</button>
        </form>
      </div>

      {typeRows.length > 1 ? (
        <div className="chips" style={{ marginBottom: 12 }}>
          <Link href={qs({ type: undefined })} className={`chip${!typeKey ? " active" : ""}`}>كل الأنواع ({num(total)})</Link>
          {typeRows.map((t) => (
            <Link key={t.entity_type} href={qs({ type: t.entity_type })} className={`chip${typeKey === t.entity_type ? " active" : ""}`}>
              {KINDS[t.entity_type]} ({num(t.n)})
            </Link>
          ))}
        </div>
      ) : null}

      {total > 0 ? (
        <p className="audit-count">
          {`بتبص على ${countN(total, "operation")}، بتبدأ من الأحدث${pages > 1 ? `، صفحة ${num(pageNo)} من ${num(pages)}` : ""}.`}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <Empty
            title="مفيش عمليات هنا"
            hint="جرّب «كل حاجة» أو امسح البحث."
            icon={<ScrollText size={18} />}
            action={<Link href="/app/admin/audit?scope=all" className="btn btn-outline btn-sm">شوف كل حاجة</Link>}
          />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الوقت</th><th>العملية</th><th>الفاعل</th><th>على العنصر</th><th className="audit-col-meta">ملخص</th><th className="audit-col-go">التفاصيل</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const who = subjects.get(r.entity_id) ?? "";
                const summary = metaSummary(r.meta_json);
                return (
                  <tr key={r.id}>
                    <td className="xs muted nowrap">{fmtDateTime(r.created_at)}</td>
                    <td className="small strong nowrap">{actionLabel(r.action, KINDS[r.entity_type])}</td>
                    <td className="small nowrap">{r.full_name ?? "النظام"}</td>
                    <td className="small nowrap">{who || <span className="muted">{KINDS[r.entity_type] ?? "عنصر"}</span>}</td>
                    <td className="xs muted audit-meta audit-col-meta">{summary || "غير محدد"}</td>
                    <td className="nowrap">
                      <Link href={`/app/admin/audit/${r.id}`} className="btn btn-outline btn-sm">الذهاب للتفاصيل</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <div className="audit-pager">
          {pageNo > 1 ? <Link href={qs({ page: String(pageNo - 1) })} className="btn btn-outline btn-sm">الأحدث</Link> : <span />}
          <span className="xs muted">صفحة {num(pageNo)} من {num(pages)}</span>
          {pageNo < pages ? <Link href={qs({ page: String(pageNo + 1) })} className="btn btn-outline btn-sm">الأقدم</Link> : <span />}
        </div>
      ) : null}

      <details className="audit-fold">
        <summary>
          قرارات اعتماد الحسابات
          <span className="audit-fold-n">{approvals.length ? countN(approvals.length, "decision") : "مفيش"}</span>
        </summary>
        {approvals.length === 0 ? <Empty icon={<ShieldCheck size={22} />} title="مفيش قرارات اعتماد لسه" hint="أي موافقة أو رفض على حساب مدرس بتتسجل هنا بوقتها." /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الوقت</th><th>القرار</th><th>على العنصر</th><th>النوع</th><th>القرار أخذه</th><th>السبب</th></tr></thead>
              <tbody>
                {approvals.map((a) => (
                  <tr key={a.id}>
                    <td className="xs muted nowrap">{fmtDateTime(a.created_at)}</td>
                    <td className="small">{DECISION[a.action] ?? DECISION[a.request_status] ?? "قرار مسجّل"}</td>
                    <td className="small nowrap">{a.target_name ?? "غير محدد"}</td>
                    <td className="small muted">{ACCOUNT_KIND[a.kind] ?? "حساب"}</td>
                    <td className="small nowrap">{a.actor_name ?? "النظام"}</td>
                    <td className="xs muted">{a.note || "غير محدد"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>

      <details className="audit-fold">
        <summary>
          قرارات المحتوى
          <span className="audit-fold-n">{keyChanges.length ? countN(keyChanges.length, "decision") : "مفيش"}</span>
        </summary>
        {keyChanges.length === 0 ? <Empty icon={<ScrollText size={22} />} title="مفيش قرارات محتوى لسه" hint="قرارات مراجعة الكورسات والمحتوى بتظهر هنا." /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الوقت</th><th>القرار</th><th>التقييم</th><th>القرار أخذه</th><th>السبب</th></tr></thead>
              <tbody>
                {keyChanges.map((h) => (
                  <tr key={h.id}>
                    <td className="xs muted nowrap">{fmtDateTime(h.created_at)}</td>
                    <td className="small">تغيير مفتاح إجابة</td>
                    <td className="small">{h.assessment_title ?? "غير محدد"}</td>
                    <td className="small nowrap">{h.actor_name ?? "النظام"}</td>
                    <td className="xs muted">{h.reason || "غير محدد"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </div>
  );
}

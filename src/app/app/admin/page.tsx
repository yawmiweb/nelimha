import Link from "next/link";
import { AlertTriangle, ClipboardList, MessageSquare, ShieldCheck, Users } from "@/components/icons";
import { PageHead, StatusBadge, Empty } from "@/components/ui";
import { StatTile } from "@/components/StatTile";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { agree, ar, countPhrase, fmtRelative } from "@/lib/format";

const ROLE_NAMES: Record<string, string> = {
  student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس",
  admin: "إدارة", support: "دعم", freelancer: "فريلانسر",
};

export default async function AdminHome() {
  const user = await requireAdminArea("/app/admin", ["admin"]);
  const queue = all<any>(
    `SELECT v.*, u.full_name, u.phone FROM verification_requests v JOIN users u ON u.id = v.user_id
     WHERE v.status = 'pending' ORDER BY v.created_at LIMIT 8`
  );
  const recentUsers = all<any>(`SELECT u.id, u.full_name, u.created_at, (SELECT role FROM user_roles r WHERE r.user_id = u.id ORDER BY CASE r.role WHEN 'teacher' THEN 0 WHEN 'student' THEN 1 ELSE 2 END LIMIT 1) AS role FROM users u ORDER BY u.created_at DESC LIMIT 6`);
  const counts = {
    pending: get<any>(`SELECT COUNT(*) c FROM verification_requests WHERE status = 'pending'`)?.c ?? 0,
    overdue: get<any>(`SELECT COUNT(*) c FROM verification_requests WHERE status = 'pending' AND created_at < ?`, new Date(Date.now() - 48 * 3600e3).toISOString())?.c ?? 0,
    users: get<any>(`SELECT COUNT(*) c FROM users`)?.c ?? 0,
    tickets: get<any>(`SELECT COUNT(*) c FROM support_tickets WHERE scope = 'platform' AND status IN ('new','in_review')`)?.c ?? 0,
    courses: get<any>(`SELECT COUNT(*) c FROM courses WHERE status = 'published'`)?.c ?? 0,
    topups: get<any>(`SELECT COUNT(*) c FROM wallet_topups WHERE status = 'pending'`)?.c ?? 0,
    orders: get<any>(`SELECT COUNT(*) c FROM subscription_orders WHERE status IN ('proof_uploaded','under_review')`)?.c ?? 0,
  };
  return (
    <div className="page">
      <PageHead title="نظرة عامة" sub="المراجعة والاعتماد والدعم المركزي" actions={<><Link href="/app/admin/money" className="btn btn-outline btn-sm">فلوس مستنية</Link><Link href="/app/admin/stats" className="btn btn-outline btn-sm">الإحصائيات</Link><Link href="/app/admin/queue" className="btn btn-primary btn-sm">قائمة الانتظار</Link></>} />
      <div className="grid-kpi" style={{ marginBottom: 16 }}>
        <StatTile href="/app/admin/queue" label={agree(counts.pending, { one: "طلب بانتظار المراجعة", two: "طلبان بانتظار المراجعة", few: "طلبات بانتظار المراجعة", many: "طلب بانتظار المراجعة" })} value={counts.pending} icon={<ClipboardList size={18} />} hint={`${countPhrase(counts.overdue, "order")} ${agree(counts.overdue, { one: "متأخر", two: "متأخران", few: "متأخرة", many: "متأخرًا" })} أكثر من 48 ساعة`} go="الانتظار" />
        <StatTile href="/app/admin/users" label={agree(counts.users, { one: "مستخدم", two: "مستخدمان", few: "مستخدمين", many: "مستخدمًا" })} value={counts.users} icon={<Users size={18} />} hint="كل الحسابات المسجلة" go="اعرض" />
        <StatTile href="/app/admin/tickets" label={agree(counts.tickets, { one: "تذكرة دعم مفتوحة", two: "تذكرتا دعم مفتوحتان", few: "تذاكر دعم مفتوحة", many: "تذكرة دعم مفتوحة" })} value={counts.tickets} icon={<MessageSquare size={18} />} hint="دعم المنصة المركزي" go="اعرض" />
        <StatTile href="/app/admin/courses" label={agree(counts.courses, { one: "كورس منشور", two: "كورسان منشوران", few: "كورسات منشورة", many: "كورس منشور" })} value={counts.courses} icon={<ShieldCheck size={18} />} hint="اضغط لمراجعة الكورسات" go="الكورسات" />
      </div>
      {counts.overdue > 0 ? (
        <div className="alert alert-warn row gap-8" style={{ alignItems: "center", marginBottom: 14 }}>
          <AlertTriangle size={16} />
          <span className="small">فيه {countPhrase(counts.overdue, "order")} {agree(counts.overdue, { one: "عدّى", two: "عدّوا", few: "عدّت", many: "عدّى" })} الهدف التشغيلي (48 ساعة) من غير قرار. مفيش قبول تلقائي.</span>
        </div>
      ) : null}
      <div className="grid-2">
      <section className="card">
        <div className="card-head"><h3>أحدث الطلبات</h3><Link href="/app/admin/queue" className="small">الكل</Link></div>
        <div className="card-body stack gap-8">
          {queue.length === 0 ? <Empty icon={<ClipboardList size={22} />} title="مفيش طلبات مستنية" hint="كل طلبات المدرسين اتراجعت، وأي طلب جديد هيظهر هنا على طول." /> : queue.map((q) => (
            <div key={q.id} className="soft-panel row between gap-8">
              <span>
                <div className="small strong">{q.full_name}، {q.kind === "student" ? "طالب" : q.kind === "teacher" ? "مدرس" : "فريلانسر"}</div>
                <div className="xs muted mono">{q.phone} · {fmtRelative(q.created_at)}</div>
              </span>
              <StatusBadge value={q.status} />
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <div className="card-head"><h3>فلوس مستنية</h3><Link href="/app/admin/money" className="small">الكل</Link></div>
        <div className="card-body stack gap-8">
          <Link href="/app/admin/money" className="soft-panel row gap-10" style={{ justifyContent: "flex-start" }}>
            <span className="small strong">طلبات شحن محفظة</span>
            <span className="badge badge-warn">{ar(counts.topups)}</span>
          </Link>
          <Link href="/app/admin/money" className="soft-panel row gap-10" style={{ justifyContent: "flex-start" }}>
            <span className="small strong">اشتراكات بانتظار التأكيد</span>
            <span className="badge badge-warn">{ar(counts.orders)}</span>
          </Link>
          <p className="xs muted" style={{ margin: 0 }}>الرقم بيتحدّث لما الأدمن يأكد أو يرفض الطلب.</p>
        </div>
      </section>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><h3>آخر الحسابات المسجلة</h3><Link href="/app/admin/users" className="small">كل المستخدمين</Link></div>
        <div className="card-body">
          <div className="admin-table">
            <div className="admin-table-head"><span>الاسم</span><span>الدور</span><span>وقت التسجيل</span></div>
            {recentUsers.length === 0 ? <p className="small muted" style={{ margin: 0 }}>مفيش حسابات لسه.</p> : recentUsers.map((u) => (
              <Link key={u.id} href="/app/admin/users" className="admin-table-row">
                <span className="small strong ellipsis">{u.full_name}</span>
                <span className="xs muted">{ROLE_NAMES[u.role] ?? "مستخدم"}</span>
                <span className="xs muted mono">{fmtRelative(u.created_at)}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

import Link from "next/link";
import { AvatarForm } from "@/components/AvatarForm";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all, get } from "@/lib/db";
import { saveMyPrefsAction } from "./actions";

const TYPES: [string, string, string][] = [
  ["result", "النتائج والتصحيح", "لما تتصحح محاولة أو تتغير درجة"],
  ["order", "الاشتراكات والمدفوعات", "تأكيد اشتراك أو رفض إثبات دفع"],
  ["ticket", "ردود الدعم", "رد جديد على تذكرة"],
  ["appeal", "الاعتراضات", "قرار في اعتراض على درجة"],
  ["reminder", "تذكيرات المواعيد", "قبل موعد تسليم أو انتهاء صلاحية"],
];

const ROLE_SHORTCUTS: Record<string, { href: string; label: string; hint: string }[]> = {
  teacher: [
    { href: "/app/teacher/profile", label: "صفحتي العامة", hint: "الاسم الظاهر والنبذة ووسائل الدعم" },
    { href: "/app/teacher/payments", label: "طرق الدفع", hint: "طرق تحصيل الاشتراكات" },
    { href: "/app/teacher/team", label: "الفريق والصلاحيات", hint: "مين يقدر يساعدك في الكورسات" },
    { href: "/app/teacher/preview/profile", label: "معاينة صفحتي", hint: "شوف صفحتك زي ما الطالب بيشوفها" },
  ],
  academy: [
    { href: "/app/academy/branches", label: "الفروع", hint: "إدارة فروع الأكاديمية" },
    { href: "/app/academy/courses", label: "كورسات الأكاديمية", hint: "كل الكورسات والفروع" },
    { href: "/app/academy/orders", label: "الاشتراكات", hint: "طلبات الاشتراك والمدفوعات" },
  ],
  admin: [
    { href: "/app/admin/catalog", label: "الكتالوج التعليمي", hint: "الأنظمة والصفوف والمواد" },
    { href: "/app/admin/users", label: "المستخدمون", hint: "الأدوار والحالات" },
    { href: "/app/admin/audit", label: "سجل التدقيق", hint: "كل العمليات الحساسة" },
  ],
  parent: [
    { href: "/app/parent/link", label: "ربط طالب", hint: "اربط ابنك برقم هاتفه" },
    { href: "/app/parent", label: "الأبناء", hint: "متابعة النتائج والتقدم" },
  ],
  student: [
    { href: "/app/student/settings", label: "إعدادات الطالب", hint: "بياناتك الدراسية والإشعارات" },
    { href: "/app/student/points", label: "نقاطي", hint: "النقاط والترتيب" },
  ],
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/app/settings");
  const prefs = all<any>(`SELECT * FROM notification_preferences WHERE user_id = ? AND channel = 'in_app'`, user.id);
  const shortcuts = ROLE_SHORTCUTS[user.primary_role] ?? [];
  const account = get<any>(`SELECT full_name, phone, email, created_at, avatar_asset_id FROM users WHERE id = ?`, user.id);

  return (
    <div className="page stack gap-16" style={{ maxWidth: 860 }}>
      <PageHead title="الإعدادات" sub="بياناتك، إشعاراتك، واختصارات حسابك" />
      {sp.saved ? <Alert tone="success">تم الحفظ.</Alert> : null}
      {sp.error ? <Alert tone="danger">{sp.error}</Alert> : null}

      <section className="card card-pad stack gap-12">
        <h3 style={{ fontSize: "1rem" }}>صورة البروفايل</h3>
        <AvatarForm back="/app/settings" currentUrl={account.avatar_asset_id ? `/api/files/${account.avatar_asset_id}` : null} />
      </section>

      <section className="card card-pad stack gap-8">
        <h3 style={{ fontSize: "1rem" }}>بيانات الحساب</h3>
        <div className="row between small"><span className="muted">الاسم</span><span className="strong">{account.full_name}</span></div>
        <div className="row between small"><span className="muted">الهاتف</span><span className="mono">{account.phone}</span></div>
        <div className="row between small"><span className="muted">تاريخ الانضمام</span><span className="mono small">{String(account.created_at).slice(0, 10)}</span></div>
        <p className="xs muted">تغيير رقم الهاتف يحتاج تحققًا — افتح تذكرة دعم.</p>
      </section>

      <section className="card card-pad">
        <h3 style={{ fontSize: "1rem" }}>الإشعارات</h3>
        <form action={saveMyPrefsAction} className="form-grid-1" style={{ marginTop: 10 }}>
          <label className="field">
            <span className="label">البريد الإلكتروني (اختياري)</span>
            <input className="input" name="email" type="email" defaultValue={account.email ?? ""} placeholder="name@example.com" />
          </label>
          {TYPES.map(([key, label, hint]) => {
            const pref = prefs.find((p) => p.type === key);
            return (
              <label key={key} className="row between gap-8 soft-panel">
                <span>
                  <span className="small strong">{label}</span>
                  <span className="xs muted" style={{ display: "block" }}>{hint}</span>
                </span>
                <input className="checkbox" type="checkbox" name={`pref_${key}`} defaultChecked={pref ? pref.enabled === 1 : true} />
              </label>
            );
          })}
          <SubmitButton className="btn btn-primary">حفظ الإعدادات</SubmitButton>
        </form>
        <p className="xs muted" style={{ marginTop: 8 }}>الإشعارات حاليًا داخل التطبيق فقط. SMS أو Push أو بريد تلقائي يحتاج مزودًا خارجيًا.</p>
      </section>

      {shortcuts.length ? (
        <section className="card">
          <div className="card-head"><h3 style={{ fontSize: "1rem" }}>إعدادات واختصارات دورك</h3></div>
          <div className="card-body stack gap-8">
            {shortcuts.map((s) => (
              <Link key={s.href} href={s.href} className="soft-panel row between gap-8 hoverable">
                <span>
                  <span className="small strong">{s.label}</span>
                  <span className="xs muted" style={{ display: "block" }}>{s.hint}</span>
                </span>
                <span className="st-go" style={{ marginTop: 0 }}>افتح</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

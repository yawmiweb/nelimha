import Link from "next/link";
import { Bell, IdCard, Image as ImageIcon, MessageCircle, Compass, Palette } from "lucide-react";
import { AvatarForm } from "@/components/AvatarForm";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all, get } from "@/lib/db";
import { optinFor } from "@/lib/whatsapp-store";
import { fmtDate } from "@/lib/format";
import { saveMyPrefsAction, setThemeAction } from "@/app/app/settings/actions";
import { setOptinAction } from "@/app/app/whatsapp/actions";

const TYPES: [string, string][] = [
  ["result", "النتائج والتصحيح"],
  ["order", "الاشتراكات والمدفوعات"],
  ["ticket", "ردود الدعم"],
  ["appeal", "الاعتراضات"],
  ["reminder", "تذكيرات المواعيد"],
];

const ROLE_SHORTCUTS: Record<string, { href: string; label: string; hint: string }[]> = {
  student: [
    { href: "/app/student/points", label: "نقاطي", hint: "النقاط والترتيب بين زمايلك" },
    { href: "/app/student/results", label: "نتايجي", hint: "درجات المحاولات والتقارير" },
    { href: "/app/student/wallet", label: "محفظتي", hint: "الاشتراكات والمدفوعات" },
  ],
  teacher: [
    { href: "/app/teacher/profile", label: "صفحتي العامة", hint: "الاسم الظاهر والنبذة ووسائل الدعم" },
    { href: "/app/teacher/payments", label: "طرق الدفع", hint: "طرق تحصيل الاشتراكات" },
    { href: "/app/teacher/team", label: "الفريق والصلاحيات", hint: "مين يقدر يساعدك في الكورسات" },
    { href: "/app/teacher/preview/profile", label: "معاينة صفحتي", hint: "شوف صفحتك زي ما الطالب بيشوفها" },
  ],
  academy: [
    { href: "/app/teacher/courses", label: "كورسات الأكاديمية", hint: "الكورسات المنشورة والمسودات" },
    { href: "/app/teacher/team", label: "الفريق والصلاحيات", hint: "مين يقدر يعدل في المحتوى" },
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
};

export async function SettingsScreen({ saved, error, theme = "light" }: { saved?: boolean; error?: string; theme?: string }) {
  const user = await requireUser("/app/settings");
  const prefs = all<any>(`SELECT * FROM notification_preferences WHERE user_id = ? AND channel = 'in_app'`, user.id);
  const me = get<any>(`SELECT full_name, phone, email, avatar_asset_id, created_at FROM users WHERE id = ?`, user.id);
  const profile = get<any>(`SELECT sp.*, g.name_ar AS grade_name, s.name_ar AS system_name FROM student_profiles sp
    LEFT JOIN grade_levels g ON g.id = sp.grade_level_id LEFT JOIN education_systems s ON s.id = sp.education_system_id
    WHERE sp.user_id = ?`, user.id);
  const waOpt = me?.phone ? optinFor(me.phone) : null;
  const waOn = !!waOpt && !waOpt.opted_out_at;
  const showWhatsApp = user.primary_role === "student" || user.primary_role === "parent";
  const shortcuts = ROLE_SHORTCUTS[user.primary_role] ?? [];

  return (
    <div className="page stack gap-16">
      <PageHead title="الإعدادات والخصوصية" sub="بياناتك وتفضيلات الإشعارات" />
      {saved ? <Alert tone="success">تم حفظ التفضيلات.</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <div className="card">
        <div className="card-head"><h3>صورة البروفايل</h3><ImageIcon size={16} color="var(--accent)" /></div>
        <div className="card-body">
          <AvatarForm back="/app/settings" currentUrl={me?.avatar_asset_id ? `/api/files/${me.avatar_asset_id}` : null} />
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>بياناتي</h3><IdCard size={16} color="var(--accent)" /></div>
        <div className="card-body">
          <div className="stack">
            <div className="kv-row"><span className="small muted">الاسم</span><span className="small strong">{me?.full_name ?? user.full_name}</span></div>
            <div className="kv-row"><span className="small muted">الهاتف</span><span className="small mono">{me?.phone ?? "—"}</span></div>
            <div className="kv-row"><span className="small muted">البريد</span><span className="small mono">{me?.email ?? "—"}</span></div>
            {profile?.grade_name ? (
              <div className="kv-row"><span className="small muted">النظام والصف</span><span className="small">{profile.system_name} · {profile.grade_name}</span></div>
            ) : null}
            <div className="kv-row"><span className="small muted">تاريخ الانضمام</span><span className="small">{fmtDate(me?.created_at)}</span></div>
          </div>
          <p className="xs muted" style={{ marginTop: 12 }}>لتغيير رقم الهاتف أو البيانات الدراسية افتح تذكرة دعم — التعديل يحتاج تحققًا.</p>
        </div>
      </div>

      {showWhatsApp ? (
        <div className="card">
          <div className="card-head"><h3>رسائل واتساب</h3><MessageCircle size={16} color="var(--accent)" /></div>
          <div className="card-body stack gap-12">
            <p className="small muted" style={{ margin: 0 }}>
              لو مدرسك بيبعت متابعة على واتساب، محتاج موافقتك الأول. لو قافل، الرسايل بتوصلك إشعار جوه التطبيق
              ومش بتتبعت على واتساب خالص.
            </p>
            <div className="row between gap-12 soft-panel" style={{ alignItems: "center", padding: "12px 14px" }}>
              <span className="row gap-8">
                <span className={`badge ${waOn ? "badge-success" : ""}`}>{waOn ? "مفعّل" : "مقفول"}</span>
                <span className="small strong">{waOn ? "موافق على رسائل واتساب" : "مش موافق على رسائل واتساب"}</span>
              </span>
              <form action={setOptinAction}>
                <input type="hidden" name="on" value={waOn ? "0" : "1"} />
                <SubmitButton className={`btn btn-sm ${waOn ? "btn-outline" : "btn-primary"}`}>{waOn ? "أوقف واتساب" : "أوافق على واتساب"}</SubmitButton>
              </form>
            </div>
            <p className="xs muted" style={{ margin: 0 }}>الرقم اللي بيتبعت عليه: <span className="mono">{me?.phone ?? "—"}</span></p>
          </div>
        </div>
      ) : null}

      <div className="card">
        <div className="card-head"><h3>الوضع</h3><Palette size={16} color="var(--accent)" /></div>
        <div className="card-body stack gap-8">
          <p className="small muted">الوضع بيفضل زي ما تختاره على كل أجهزتك، والافتراضي يتبع النظام.</p>
          <form action={setThemeAction} className="stack gap-8">
            <label className="pref-row"><span className="small">فاتح</span><input type="radio" name="theme" value="light" defaultChecked={theme !== "dark" && theme !== "system"} /></label>
            <label className="pref-row"><span className="small">غامق</span><input type="radio" name="theme" value="dark" defaultChecked={theme === "dark"} /></label>
            <label className="pref-row"><span className="small">يتبع النظام</span><input type="radio" name="theme" value="system" defaultChecked={theme === "system"} /></label>
            <div style={{ marginTop: 6 }}><SubmitButton className="btn btn-primary btn-sm">حفظ الوضع</SubmitButton></div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>الإشعارات داخل التطبيق</h3><Bell size={16} color="var(--accent)" /></div>
        <div className="card-body">
          <form action={saveMyPrefsAction} className="stack gap-8">
            {TYPES.map(([key, label]) => {
              const pref = prefs.find((p) => p.type === key);
              return (
                <label key={key} className="pref-row">
                  <span className="small">{label}</span>
                  <input className="switch" type="checkbox" name={`pref_${key}`} defaultChecked={pref ? pref.enabled === 1 : true} />
                </label>
              );
            })}
            <label className="field" style={{ marginTop: 6 }}>
              <span className="label">البريد الإلكتروني (اختياري)</span>
              <input className="input" name="email" type="email" defaultValue={me?.email ?? ""} placeholder="name@example.com" />
              <span className="hint">بنستخدمه للدخول واستعادة كلمة المرور.</span>
            </label>
            <div style={{ marginTop: 6 }}><SubmitButton className="btn btn-primary">حفظ التفضيلات</SubmitButton></div>
          </form>
          <p className="xs muted" style={{ marginTop: 10 }}>الإشعارات الحالية داخل التطبيق فقط. Push/SMS/Email تحتاج مزودًا خارجيًا ومفاتيحه.</p>
        </div>
      </div>

      {shortcuts.length ? (
        <div className="card">
          <div className="card-head"><h3>اختصارات دورك</h3><Compass size={16} color="var(--accent)" /></div>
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
        </div>
      ) : null}
    </div>
  );
}

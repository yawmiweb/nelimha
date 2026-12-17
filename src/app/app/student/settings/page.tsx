import { AvatarForm } from "@/components/AvatarForm";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all, get } from "@/lib/db";
import { saveNotificationPrefsAction } from "../actions";
import { setOptinAction } from "@/app/app/whatsapp/actions";
import { optinFor } from "@/lib/whatsapp-store";
import { Bell, IdCard, Image as ImageIcon, MessageCircle } from "lucide-react";

const TYPES: [string, string][] = [
  ["result", "النتائج والتصحيح"],
  ["order", "الاشتراكات والمدفوعات"],
  ["ticket", "ردود الدعم"],
  ["appeal", "الاعتراضات"],
  ["reminder", "تذكيرات المواعيد"],
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser("/app/student/settings");
  const prefs = all<any>(`SELECT * FROM notification_preferences WHERE user_id = ? AND channel = 'in_app'`, user.id);
  const waOpt = user.phone ? optinFor(user.phone) : null;
  const waOn = !!waOpt && !waOpt.opted_out_at;
  const me = get<any>(`SELECT avatar_asset_id FROM users WHERE id = ?`, user.id);
  const profile = get<any>(`SELECT sp.*, g.name_ar AS grade_name, s.name_ar AS system_name FROM student_profiles sp
    LEFT JOIN grade_levels g ON g.id = sp.grade_level_id LEFT JOIN education_systems s ON s.id = sp.education_system_id WHERE sp.user_id = ?`, user.id);

  return (
    <div className="page">
      <PageHead title="الإعدادات والخصوصية" sub="بياناتك وتفضيلات الإشعارات" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم حفظ التفضيلات.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>صورة البروفايل</h3><ImageIcon size={16} color="var(--accent)" /></div>
        <div className="card-body">
          <AvatarForm back="/app/student/settings" currentUrl={me?.avatar_asset_id ? `/api/files/${me.avatar_asset_id}` : null} />
        </div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>بياناتي</h3><IdCard size={16} color="var(--accent)" /></div>
        <div className="card-body">
          <div className="stack">
            <div className="kv-row"><span className="small muted">الاسم</span><span className="small strong">{user.full_name}</span></div>
            <div className="kv-row"><span className="small muted">الهاتف</span><span className="small mono">{user.phone}</span></div>
            <div className="kv-row"><span className="small muted">البريد</span><span className="small mono">{user.email ?? "—"}</span></div>
            <div className="kv-row"><span className="small muted">النظام والصف</span><span className="small">{profile?.system_name} · {profile?.grade_name}</span></div>
          </div>
          <p className="xs muted" style={{ marginTop: 12 }}>لتغيير رقم الهاتف أو البيانات الدراسية افتح تذكرة دعم — التعديل يحتاج تحققًا.</p>
        </div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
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
          <p className="xs muted" style={{ margin: 0 }}>الرقم اللي بيتبعت عليه: <span className="mono">{user.phone ?? "—"}</span></p>
        </div>
      </div>
      <div className="card">
        <div className="card-head"><h3>الإشعارات داخل التطبيق</h3><Bell size={16} color="var(--accent)" /></div>
        <div className="card-body">
          <form action={saveNotificationPrefsAction} className="stack gap-8">
            {TYPES.map(([key, l]) => {
              const pref = prefs.find((p) => p.type === key);
              return (
                <label key={key} className="pref-row">
                  <span className="small">{l}</span>
                  <input className="switch" type="checkbox" name={`pref_${key}`} defaultChecked={pref ? pref.enabled === 1 : true} />
                </label>
              );
            })}
            <div style={{ marginTop: 6 }}><SubmitButton className="btn btn-primary">حفظ التفضيلات</SubmitButton></div>
          </form>
          <p className="xs muted" style={{ marginTop: 10 }}>الإشعارات الحالية داخل التطبيق فقط. Push/SMS/Email تحتاج مزودًا خارجيًا ومفاتيحه.</p>
        </div>
      </div>
    </div>
  );
}

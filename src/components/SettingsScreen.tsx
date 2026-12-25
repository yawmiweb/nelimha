import Link from "next/link";
import { ChevronDown, Bell, IdCard, Image as ImageIcon, MessageCircle, Compass, Palette, ShieldCheck, MonitorSmartphone, LogOut } from "@/components/icons";
import { AvatarForm } from "@/components/AvatarForm";
import { Alert, PageHead, SectionCard, initialsOf } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireUser } from "@/lib/access";
import { all, get } from "@/lib/db";
import { optinFor } from "@/lib/whatsapp-store";
import { ar, countN, fmtDate, latinDigits, plainGrade } from "@/lib/format";
import { saveMyPrefsAction, setThemeAction, saveProfileAction, savePrivacyAction, endSessionAction, setAppearanceAction } from "@/app/app/settings/actions";
import { TEMPLATES, PALETTES } from "@/lib/appearance";
import { AppearanceSync } from "@/components/AppearanceSync";
import { currentSessionInfo, deviceLabel } from "@/lib/session-info";
import { setOptinAction } from "@/app/app/whatsapp/actions";
import { notificationTypesFor } from "@/lib/notification-types";
import { planAllows } from "@/lib/plans";

const TYPE_HINTS: Record<string, string> = {
  result: "بتوصلك لما تقييم يتصحح وتظهر نتيجته.",
  order: "لما اشتراك أو دفعة تتأكد أو تترفض.",
  ticket: "لما الدعم يرد على تذكرة فتحتها.",
  appeal: "لما اعتراض على درجة يتراجع ويتحدد له قرار.",
  reminder: "قبل ميعاد محاضرة أو تسليم بساعات.",
};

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
    { href: "/app/teacher/courses", label: "كورساتي", hint: "الكورسات المنشورة والمسودات" },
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

export async function SettingsScreen({ saved, error, theme = "light", template = "classic", palette = "nelimha", canTheme = true }: { saved?: boolean; error?: string; theme?: string; template?: string; palette?: string; canTheme?: boolean }) {
  const user = await requireUser("/app/settings");
  const prefs = all<any>(`SELECT * FROM notification_preferences WHERE user_id = ? AND channel = 'in_app'`, user.id);
  const me = get<any>(`SELECT full_name, phone, email, avatar_asset_id, created_at FROM users WHERE id = ?`, user.id);
  const profile = get<any>(`SELECT sp.*, g.name_ar AS grade_name, s.name_ar AS system_name FROM student_profiles sp
    LEFT JOIN grade_levels g ON g.id = sp.grade_level_id LEFT JOIN education_systems s ON s.id = sp.education_system_id
    WHERE sp.user_id = ?`, user.id);
  const isStudent = Boolean(get(`SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'student'`, user.id));
  const isParent = Boolean(get(`SELECT 1 AS x FROM user_roles WHERE user_id = ? AND role = 'parent'`, user.id));
  const parentProfile = isParent ? get<any>(`SELECT relation FROM parent_profiles WHERE user_id = ?`, user.id) : null;
  const systems = isStudent ? all<any>(`SELECT id, name_ar FROM education_systems ORDER BY sort, name_ar`) : [];
  const grades = isStudent ? all<any>(`SELECT id, name_ar, system_id FROM grade_levels ORDER BY sort, name_ar`) : [];
  const privacyRows = all<any>(`SELECT key, value FROM user_privacy WHERE user_id = ?`, user.id);
  const pv = (k: string, dflt = true) => {
    const row = privacyRows.find((r) => r.key === k);
    return row ? row.value === "1" : dflt;
  };
  const sessions = currentSessionInfo(user.id);
  const waOpt = me?.phone ? optinFor(me.phone) : null;
  const waOn = !!waOpt && !waOpt.opted_out_at;
  const showWhatsApp = user.primary_role === "student" || user.primary_role === "parent";
  const teacherProfile = get<any>(`SELECT display_name, headline, specialty, governorate, years_experience, bio FROM teacher_profiles WHERE user_id = ?`, user.id);
  const publishedCourses = Number(get<any>(`SELECT COUNT(*) c FROM courses WHERE teacher_user_id = ? AND status = 'published'`, user.id)?.c ?? 0);
  const shortcuts = ROLE_SHORTCUTS[user.primary_role] ?? [];
  const TYPES = notificationTypesFor(user.primary_role);

  const role = user.primary_role;
  const gradeText = profile?.grade_name ? plainGrade(profile.grade_name) : "";
  const displayName = teacherProfile?.display_name ?? me?.full_name ?? user.full_name;
  const initials = initialsOf(displayName);
  const headline = role === "teacher"
    ? [teacherProfile?.specialty, teacherProfile?.governorate, Number(teacherProfile?.years_experience ?? 0) > 0 ? `خبرة ${ar(Number(teacherProfile?.years_experience))} سنة` : null].filter(Boolean).join(" · ") || "مدرس"
    : role === "student" ? `طالب${gradeText ? " · " + gradeText : ""}`
      : role === "parent" ? `ولي أمر${parentProfile?.relation ? " · " + parentProfile.relation : ""}`
        : "إدارة المنصة";
  const bioLine = teacherProfile?.bio ? latinDigits(teacherProfile.bio) : role === "teacher" ? "مفيش نبذة بعد، اكتبها من صفحة «صفحتي العامة»." : "مفيش نبذة، الحساب ده مش صفحة عامة.";
  const studentLine = role === "teacher"
    ? `مدرس${planAllows(user.id, "verified_badge") ? " · موثّق" : ""}`
    : role === "parent" ? `ولي أمر${parentProfile?.relation ? " · " + parentProfile.relation : ""}`
      : role === "admin" ? "إدارة المنصة"
        : `طالب${gradeText ? " · " + gradeText : ""}`;
  const teacherLine = role === "teacher" ? "اسمك وكورساتك ووسائل الدعم"
    : role === "student" ? "اسمك وصفّك وتقدّمك"
      : role === "parent" ? "صلة القرابة والابن المرتبط"
        : "دورك في المنصة";

  return (<>
      <AppearanceSync template={template} palette={palette} />
      
    <div className="page stack gap-16">
      <PageHead title="الإعدادات والخصوصية" sub="بياناتك وتفضيلات الإشعارات" />
      {saved ? <Alert tone="success">تم حفظ التفضيلات.</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <details className="soft-panel set-sec">
        <summary className="set-sum">
          <span className="strong">حسابك</span>
          <ChevronDown size={16} className="collapse-chev" />
          <span className="xs muted set-sum-sub">صورتك وبياناتك الأساسية اللي بتظهر للمدرس والطلاب.</span>
        </summary>
        <div className="set-body stack gap-12">
      <SectionCard title="صورة البروفايل" action={<ImageIcon size={16} color="var(--accent)" />} pad>
          <AvatarForm back="/app/settings" currentUrl={me?.avatar_asset_id ? `/api/files/${me.avatar_asset_id}` : null} />
      </SectionCard>

      <SectionCard title="بياناتي" action={<IdCard size={16} color="var(--accent)" />} pad>
          <form action={saveProfileAction} className="stack gap-10">
            {isStudent ? (
              <div className="field">
                <span className="label">الاسم بالكامل</span>
                <div className="name-readonly">{me?.full_name ?? user.full_name}</div>
                <span className="hint">الاسم رباعي ومش بيتغير من هنا. لو محتاج تصحيح، الإدارة هي اللي بتعدله.</span>
              </div>
            ) : (
              <label className="field">
                <span className="label">الاسم بالكامل</span>
                <input className="input" name="full_name" defaultValue={me?.full_name ?? user.full_name} required minLength={3} maxLength={60} />
              </label>
            )}
            {isStudent ? (
              <>
                <label className="field">
                  <span className="label">النظام الدراسي</span>
                  <select className="input" name="education_system_id" defaultValue={profile?.education_system_id ?? ""}>
                    <option value="">اختار النظام</option>
                    {systems.map((sy) => <option key={sy.id} value={sy.id}>{sy.name_ar}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="label">الصف</span>
                  <select className="input" name="grade_level_id" defaultValue={profile?.grade_level_id ?? ""}>
                    <option value="">اختار الصف</option>
                    {grades.map((g) => <option key={g.id} value={g.id}>{plainGrade(g.name_ar)}</option>)}
                  </select>
                  <span className="hint">لازم الصف يكون تابع للنظام المختار، والنظام مش بيتغيّر من غير تحقق.</span>
                </label>
              </>
            ) : null}
            {isParent ? (
              <label className="field">
                <span className="label">صلة القرابة بالطالب</span>
                <select className="input" name="relation" defaultValue={parentProfile?.relation ?? "ولي أمر"}>
                  {["ولي أمر", "أب", "أم", "أخ", "أخت", "جد", "جدة", "عم", "خال", "أخرى"].map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <span className="hint">بتظهر في ملفك عند المدرس وإدارة المنصة.</span>
              </label>
            ) : null}
            <div className="kv-row"><span className="small muted">الهاتف</span><span className="small mono">{me?.phone ?? "غير محدد"}</span></div>
            <div className="kv-row"><span className="small muted">تاريخ الانضمام</span><span className="small">{fmtDate(me?.created_at)}</span></div>
            <SubmitButton className="btn btn-primary btn-block">حفظ البيانات</SubmitButton>
          </form>
          <p className="xs muted" style={{ marginTop: 10 }}>رقم الهاتف بيتغيّر من تذكرة دعم لأنه محتاج تحقق.</p>
      </SectionCard>

        </div>
      </details>

      <details className="soft-panel set-sec">
        <summary className="set-sum">
          <span className="strong">الخصوصية والأمان</span>
          <ChevronDown size={16} className="collapse-chev" />
          <span className="xs muted set-sum-sub">مين يشوف إيه عنك، والأجهزة اللي داخلة على حسابك، وموافقتك على رسايل واتساب.</span>
        </summary>
        <div className="set-body stack gap-12">
      {isStudent ? (
      <SectionCard title="الخصوصية" action={<ShieldCheck size={16} color="var(--accent)" />} pad>
          <form action={savePrivacyAction} className="stack gap-8">
            <label className="pref-row"><span className="small">اسمي يظهر في لوحة الشرف</span><input className="switch" type="checkbox" name="pv_show_name" defaultChecked={pv("show_name")} /></label>
            <label className="pref-row"><span className="small">نقاطي تظهر للزمايل</span><input className="switch" type="checkbox" name="pv_show_points" defaultChecked={pv("show_points")} /></label>
            <label className="pref-row"><span className="small">تقدّمي يتشارك مع ولي أمري</span><input className="switch" type="checkbox" name="pv_show_progress" defaultChecked={pv("show_progress")} /></label>
            <label className="pref-row"><span className="small">المدرس يقدر يتواصل معايا</span><input className="switch" type="checkbox" name="pv_teacher_contact" defaultChecked={pv("teacher_contact")} /></label>
            <SubmitButton className="btn btn-primary btn-block">حفظ الخصوصية</SubmitButton>
          </form>
      </SectionCard>
      ) : null}

      <SectionCard title="الأجهزة والجلسات" action={<MonitorSmartphone size={16} color="var(--accent)" />} pad>
          {sessions.map((s2) => (
            <div key={s2.id} className="soft-panel row between gap-12" style={{ alignItems: "center", padding: "10px 12px" }}>
              <span className="stack gap-2">
                <span className="small strong">{deviceLabel(s2.user_agent)}</span>
                <span className="xs muted">بدأت {fmtDate(s2.created_at)} · آخر نشاط {fmtDate(s2.last_seen_at ?? s2.created_at)}</span>
              </span>
              <span className="badge badge-success">الجلسة الحالية</span>
            </div>
          ))}
          <p className="xs muted" style={{ margin: 0 }}>المنصة بتسمح بجهاز واحد في نفس الوقت، الدخول من جهاز تاني بيقفل الجلسة دي.</p>
          <form action={endSessionAction}>
            <SubmitButton className="btn btn-outline btn-block"><LogOut size={14} /> إنهاء الجلسة</SubmitButton>
          </form>
      </SectionCard>

      {showWhatsApp ? (
        <SectionCard title="رسائل واتساب" action={<MessageCircle size={16} color="var(--accent)" />} pad>
            <p className="small muted" style={{ margin: 0 }}>
              لو مدرسك بيبعت متابعة على واتساب، محتاج موافقتك الأول. لو قافل، الرسائل بتوصلك إشعار جوه التطبيق
              ومش بتتبعت على واتساب خالص.
            </p>
            <div className="stack gap-10 soft-panel" style={{ padding: "12px 14px" }}>
              <span className="row gap-8 wrap">
                <span className={`badge ${waOn ? "badge-success" : ""}`}>{waOn ? "مفعّل" : "مقفول"}</span>
                <span className="small strong">{waOn ? "موافق على رسائل واتساب" : "مش موافق على رسائل واتساب"}</span>
              </span>
              <form action={setOptinAction}>
                <input type="hidden" name="on" value={waOn ? "0" : "1"} />
                <SubmitButton className={`btn btn-block ${waOn ? "btn-outline" : "btn-primary"}`}>{waOn ? "أوقف واتساب" : "أوافق على واتساب"}</SubmitButton>
              </form>
            </div>
            <p className="xs muted" style={{ margin: 0 }}>الرقم اللي بيتبعت عليه: <span className="mono">{me?.phone ?? "غير محدد"}</span></p>
        </SectionCard>
      ) : null}

        </div>
      </details>

      <details className="soft-panel set-sec">
        <summary className="set-sum">
          <span className="strong">التفضيلات</span>
          <ChevronDown size={16} className="collapse-chev" />
          <span className="xs muted set-sum-sub">شكل المنصة، والإشعارات اللي توصلك، واختصارات دورك.</span>
        </summary>
        <div className="set-body stack gap-12">
      <SectionCard title="القالب والسمة" action={<Palette size={16} color="var(--accent)" />} pad>
          <p className="small muted">القالب بيغيّر شكل التنقل وترتيب القوايم وأيقوناتها. السمة بتغيّر الألوان بس، وبتشتغل مع أي قالب.</p>
          {canTheme ? null : (
            <div className="soft-panel stack gap-6" style={{ padding: "10px 12px" }}>
              <span className="small strong">السمات والقوالب في الخطط المدفوعة</span>
              <span className="xs muted">خطتك الحالية شغالة بالشكل الأساسي. لو عايز تغيّر القالب أو الألوان، رقّي خطتك من صفحة الخطط.</span>
              <Link href="/app/teacher/plan" className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start" }}>الخطط</Link>
            </div>
          )}
          <form action={setAppearanceAction} className="stack gap-12" style={canTheme ? undefined : { display: "none" }}>
            <div className="stack gap-6">
              <span className="label">القالب</span>
              {TEMPLATES.map((t) => (
                <label key={t.key} className="pref-row">
                  <span className="stack gap-2">
                    <span className="small strong">{t.name}</span>
                    <span className="xs muted">{t.hint}</span>
                  </span>
                  <input type="radio" name="template" value={t.key} defaultChecked={template === t.key} />
                </label>
              ))}
            </div>
            <div className="stack gap-6">
              <span className="label">السمة</span>
              {PALETTES.map((p) => (
                <label key={p.key} className="pref-row">
                  <span className="stack gap-2">
                    <span className="small strong">{p.name}</span>
                    <span className="xs muted">{p.hint}</span>
                  </span>
                  <input type="radio" name="palette" value={p.key} defaultChecked={palette === p.key} />
                </label>
              ))}
            </div>
            <SubmitButton className="btn btn-primary btn-block">حفظ الشكل</SubmitButton>
          </form>
      </SectionCard>

      <SectionCard title="الوضع" action={<Palette size={16} color="var(--accent)" />} pad>
          <p className="small muted">الوضع بيفضل زي ما تختاره على كل أجهزتك. الافتراضي فاتح، وتقدر تخليه يتبع إعداد جهازك.</p>
          <form action={setThemeAction} className="stack gap-8">
            <label className="pref-row"><span className="small">فاتح</span><input type="radio" name="theme" value="light" defaultChecked={theme !== "dark" && theme !== "system"} /></label>
            <label className="pref-row"><span className="small">غامق</span><input type="radio" name="theme" value="dark" defaultChecked={theme === "dark"} /></label>
            <label className="pref-row"><span className="small">يتبع النظام</span><input type="radio" name="theme" value="system" defaultChecked={theme === "system"} /></label>
            <SubmitButton className="btn btn-primary btn-block">حفظ الوضع</SubmitButton>
          </form>
      </SectionCard>

      <SectionCard title="الإشعارات داخل التطبيق" action={<Bell size={16} color="var(--accent)" />} pad>
          <form action={saveMyPrefsAction} className="stack gap-8">
            {TYPES.map(([key, label]) => {
              const pref = prefs.find((p) => p.type === key);
              return (
                <label key={key} className="pref-row">
                  <span className="stack gap-2">
                    <span className="small">{label}</span>
                    <span className="xs muted">{TYPE_HINTS[key] ?? "إشعار جوه التطبيق."}</span>
                  </span>
                  <input className="switch" type="checkbox" name={`pref_${key}`} defaultChecked={pref ? pref.enabled === 1 : true} />
                </label>
              );
            })}
            <label className="field" style={{ marginTop: 6 }}>
              <span className="label">البريد الإلكتروني (اختياري)</span>
              <input className="input" name="email" type="email" defaultValue={me?.email ?? ""} placeholder="name@example.com" />
              <span className="hint">بنستخدمه للدخول واستعادة كلمة المرور.</span>
            </label>
            <SubmitButton className="btn btn-primary btn-block">حفظ التفضيلات</SubmitButton>
          </form>
          <p className="xs muted" style={{ marginTop: 10 }}>الإشعارات الحالية جوه التطبيق بس. الرسايل على الموبايل أو البريد الإلكتروني محتاجة مزود خارجي ومفاتيحه.</p>
      </SectionCard>

      {shortcuts.length ? (
        <SectionCard title="اختصارات دورك" action={<Compass size={16} color="var(--accent)" />} pad>
            {shortcuts.map((s) => (
              <Link key={s.href} href={s.href} className="soft-panel row between gap-8 hoverable">
                <span>
                  <span className="small strong">{s.label}</span>
                  <span className="xs muted" style={{ display: "block" }}>{s.hint}</span>
                </span>
                <span className="st-go" style={{ marginTop: 0 }}>افتح</span>
              </Link>
            ))}
        </SectionCard>
      ) : null}
        </div>
      </details>

      <details className="soft-panel set-sec">
        <summary className="set-sum">
          <span className="strong">شكل حسابك لغيرك</span>
          <ChevronDown size={16} className="collapse-chev" />
          <span className="xs muted set-sum-sub">ده اللي بيشوفه غيرك عنك في المنصة، وبيتغيّر مع أي تعديل فوق.</span>
        </summary>
        <div className="set-body stack gap-12">
        <div className="set-preview">
          <div className="set-pv">
            <span className="set-pv-tag">من ناحية الطالب</span>
            <div className="set-pv-profile">
              <div className="set-pv-head">
                <span className="set-pv-avatar">{initials}</span>
                <span className="stack gap-2">
                  <span className="strong">{displayName}</span>
                  <span className="xs muted">{headline}</span>
                </span>
              </div>
              <p className="set-pv-bio">{bioLine}</p>
              <div className="set-pv-actions">
                <span className="btn btn-primary btn-sm">تواصل</span>
                <span className="btn btn-outline btn-sm">واتساب</span>
              </div>
              <span className="xs muted">{publishedCourses > 0 ? `${countN(publishedCourses, "course")} منشور على صفحتك` : "مفيش كورسات منشورة بتظهر للطلاب"}</span>
            </div>
          </div>
          <div className="set-pv">
            <span className="set-pv-tag">من ناحية المدرس</span>
            <div className="set-pv-profile">
              <div className="set-pv-head">
                <span className="set-pv-avatar">{initials}</span>
                <span className="stack gap-2">
                  <span className="strong">{displayName}</span>
                  <span className="xs muted">{headline}</span>
                </span>
              </div>
              <p className="set-pv-bio">{bioLine}</p>
              <div className="set-pv-actions">
                <span className="btn btn-primary btn-sm">تواصل</span>
                <span className="btn btn-outline btn-sm">واتساب</span>
              </div>
              <span className="xs muted">{teacherLine}</span>
            </div>
          </div>
        </div>
        </div>
      </details>
    </div>
  </>
  );

}

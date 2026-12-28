import { AvatarForm } from "@/components/AvatarForm";
import { CoverForm } from "@/components/CoverForm";
import { teacherCoverUrl } from "@/lib/teacher-cover";
import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { saveProfileAction } from "../actions";
import { StyledSelect } from "@/components/StyledSelect";

export default async function TeacherProfile({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/profile", ["teacher"]);
  const me = get<any>(`SELECT avatar_asset_id FROM users WHERE id = ?`, user.id);
  const profile = get<any>(`SELECT * FROM teacher_profiles WHERE user_id = ?`, user.id);
  const channels = all<any>(`SELECT * FROM teacher_support_channels WHERE teacher_user_id = ?`, user.id);
  const ch = (kind: string) => channels.find((c) => c.kind === kind)?.value ?? "";
  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <PageHead title="صفحتي العامة" sub="ما يراه الطلاب في صفحتك وصفحة كورساتك" />
      {sp.saved ? <div style={{ marginBottom: 14 }}><Alert tone="success">تم الحفظ.</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      <div className="card card-pad stack gap-12" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: "1rem" }}>غلاف الصفحة</h3>
        <CoverForm currentUrl={teacherCoverUrl(user.id)} specialty={profile?.specialty ?? null} />
      </div>
      <div className="card card-pad stack gap-12" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: "1rem" }}>صورة البروفايل</h3>
        <AvatarForm back="/app/teacher/profile" currentUrl={me?.avatar_asset_id ? `/api/files/${me.avatar_asset_id}` : null} />
      </div>
      {profile && profile.status !== "approved" ? <div style={{ marginBottom: 14 }}><Alert tone="warn">حسابك {profile.status === "pending" ? "قيد الاعتماد" : profile.status}. النشر متاح بعد الاعتماد.</Alert></div> : null}
      <form noValidate action={saveProfileAction} className="card card-pad form-grid-1">
        <div className="form-grid">
          <label className="field"><span className="label">الاسم الظاهر</span><input className="input" name="displayName" defaultValue={profile?.display_name ?? ""} required /></label>
          <label className="field"><span className="label">العنوان التعريفي</span><textarea className="textarea" name="headline" rows={2} maxLength={140} defaultValue={profile?.headline ?? ""} /></label>
          <label className="field"><span className="label">المحافظة</span><input className="input" name="governorate" defaultValue={profile?.governorate ?? ""} /></label>
          <label className="field"><span className="label">سنة التخرج</span><input className="input" type="number" name="qualYear" min={1950} max={2040} defaultValue={profile?.qualification_year ?? ""} /></label>
          <label className="field"><span className="label">سنوات الخبرة</span><input className="input" type="number" name="years" min={0} defaultValue={profile?.years_experience ?? 0} /></label>
          <label className="field"><span className="label">المؤهل</span><input className="input" name="qualification" defaultValue={profile?.qualification ?? ""} placeholder="مثال: بكالوريوس علوم، قسم رياضيات" /></label>
          <label className="field"><span className="label">قناة يوتيوب</span><input className="input" name="youtube" dir="ltr" defaultValue={profile?.youtube_channel ?? ""} /></label>
          <label className="field"><span className="label">فيديو تعريفي (حتى 5 دقائق)</span><input className="input" name="sample" dir="ltr" defaultValue={profile?.sample_video_url ?? ""} /></label>
          <label className="field"><span className="label">قالب الصفحة</span>
            <StyledSelect className="select" name="theme" defaultValue={profile?.theme_key ?? "clean"}>
              <option value="clean">أبيض نظيف</option><option value="dark">داكن راقٍ</option><option value="fresh">أزرق تعليمي</option>
            </StyledSelect>
          </label>
          <label className="field"><span className="label">اللون الأساسي</span><input className="input" name="accent" type="color" defaultValue={profile?.accent_color ?? "#8859FF"} /></label>
        </div>
        <label className="field"><span className="label">نبذة</span><textarea className="textarea" name="bio" defaultValue={profile?.bio ?? ""} /></label>
        <div className="divider" />
        <h3 style={{ fontSize: "1rem" }}>وسائل الدعم</h3>
        <div className="form-grid">
          <label className="field"><span className="label">واتساب</span><input className="input" name="whatsapp" dir="ltr" defaultValue={ch("whatsapp")} /></label>
          <label className="field"><span className="label">تليجرام</span><input className="input" name="telegram" dir="ltr" defaultValue={ch("telegram")} placeholder="@nelimha" /></label>
          <label className="field"><span className="label">مواعيد الدعم</span><input className="input" name="hours" defaultValue={ch("hours")} /></label>
          <label className="field"><span className="label">قواعد التواصل</span><input className="input" name="rules" defaultValue={ch("rules")} /></label>
          <label className="field"><span className="label">جروب واتساب</span><input className="input" name="groupWhatsapp" dir="ltr" defaultValue={ch("group_whatsapp")} placeholder="https://chat.whatsapp.com/..." /></label>
          <label className="field"><span className="label">جروب تليجرام</span><input className="input" name="groupTelegram" dir="ltr" defaultValue={ch("group_telegram")} placeholder="https://t.me/..." /></label>
        </div>
        <SubmitButton className="btn btn-primary btn-block">حفظ بيانات الصفحة</SubmitButton>
      </form>
    </div>
  );
}

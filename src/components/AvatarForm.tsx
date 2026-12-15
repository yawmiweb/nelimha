import { uploadAvatarAction } from "@/lib/actions/avatar";

/** رفع صورة البروفايل — بيظهر في نفس المكان في كل الأدوار. */
export function AvatarForm({ back, currentUrl }: { back: string; currentUrl?: string | null }) {
  return (
    <form action={uploadAvatarAction} className="row gap-12 wrap" style={{ alignItems: "center" }} encType="multipart/form-data">
      <input type="hidden" name="back" value={back} />
      <span className="avatar-preview" aria-hidden={currentUrl ? undefined : true}>
        {currentUrl ? <img src={currentUrl} alt="" /> : <span className="xs muted">مفيش صورة</span>}
      </span>
      <label className="field" style={{ margin: 0 }}>
        <span className="label">صورة البروفايل</span>
        <input className="input" type="file" name="avatar" accept="image/png,image/jpeg,image/webp" />
      </label>
      <button className="btn btn-primary btn-sm" type="submit">حفظ الصورة</button>
      <span className="xs muted">PNG أو JPG أو WebP، لحد ٤ ميجا.</span>
    </form>
  );
}

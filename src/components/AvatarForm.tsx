import { uploadAvatarAction } from "@/lib/actions/avatar";
import { FilePick } from "@/components/FilePick";

/** رفع صورة البروفايل — بيظهر في نفس المكان في كل الأدوار. */
export function AvatarForm({ back, currentUrl }: { back: string; currentUrl?: string | null }) {
  return (
    <form action={uploadAvatarAction} className="row gap-12 wrap" style={{ alignItems: "center" }} encType="multipart/form-data">
      <input type="hidden" name="back" value={back} />
      <span className="avatar-preview" aria-hidden={currentUrl ? undefined : true}>
        {currentUrl ? <img src={currentUrl} alt="" /> : <span className="xs muted">مفيش صورة</span>}
      </span>
      <FilePick name="avatar" accept="image/png,image/jpeg,image/webp" label="اختار صورة" hint="PNG أو JPG أو WebP، لحد ٤ ميجا" />
      <button className="btn btn-primary btn-sm" type="submit">حفظ الصورة</button>
    </form>
  );
}

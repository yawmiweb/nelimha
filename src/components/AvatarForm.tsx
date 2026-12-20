import { uploadAvatarAction } from "@/lib/actions/avatar";
import { FilePick } from "@/components/FilePick";
import { UserRound } from "@/components/icons";

/** رفع صورة البروفايل، بيظهر في نفس المكان في كل الأدوار. */
export function AvatarForm({ back, currentUrl }: { back: string; currentUrl?: string | null }) {
  return (
    <form action={uploadAvatarAction} className="avatar-row" encType="multipart/form-data">
      <input type="hidden" name="back" value={back} />
      <span className="avatar-preview" aria-hidden={currentUrl ? undefined : true}>
        {currentUrl ? <img src={currentUrl} alt="" /> : <UserRound size={22} aria-hidden />}
      </span>
      <FilePick name="avatar" accept="image/png,image/jpeg,image/webp" label="اختار صورة" hint="" maxMb={4} />
      <button className="btn btn-primary btn-sm" type="submit">حفظ الصورة</button>
      <span className="xs muted avatar-hint">PNG أو JPG أو WebP، لحد 4 ميجا</span>
    </form>
  );
}

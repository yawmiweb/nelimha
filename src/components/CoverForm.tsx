import { FilePick } from "@/components/FilePick";
import { SubmitButton } from "@/components/SubmitButton";
import { removeTeacherCoverAction, uploadTeacherCoverAction } from "@/lib/actions/teacher-cover";

/** غلاف صفحة المدرس: رفع صورة من الجهاز، بمعاينة زي ما هتظهر. */
export function CoverForm({ currentUrl }: { currentUrl?: string | null }) {
  return (
    <div className="stack gap-10">
      <div className="cover-preview" style={currentUrl ? { backgroundImage: `url(${currentUrl})` } : undefined}>
        {currentUrl ? null : <span className="cover-hint">مفيش غلاف مرفوع لسه، والصفحة بتتعرض بتدرّج من لونك.</span>}
      </div>
      <form action={uploadTeacherCoverAction} className="row gap-8 wrap" encType="multipart/form-data">
        <FilePick name="cover" accept="image/png,image/jpeg,image/webp" label="اختار صورة الغلاف من جهازك" hint="" maxMb={6} />
        <SubmitButton className="btn btn-primary btn-sm">حفظ الغلاف</SubmitButton>
        <span className="xs muted">PNG أو JPG أو WebP، لحد 6 ميجا. أفضل مقاس 1200×400.</span>
      </form>
      {currentUrl ? (
        <form action={removeTeacherCoverAction}>
          <SubmitButton className="btn btn-ghost btn-sm">شيل الغلاف</SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

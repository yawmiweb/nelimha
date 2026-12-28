import { FilePick } from "@/components/FilePick";
import { Icon } from "@/lib/icons";
import { subjectIconKey } from "@/lib/subject-icon";
import { toneForSubject } from "@/lib/cover-tone";
import { SubmitButton } from "@/components/SubmitButton";
import { removeTeacherCoverAction, uploadTeacherCoverAction } from "@/lib/actions/teacher-cover";

/** غلاف صفحة المدرس: رفع صورة من الجهاز، بمعاينة زي ما هتظهر. */
export function CoverForm({ currentUrl, specialty }: { currentUrl?: string | null; specialty?: string | null }) {
  const tone = toneForSubject(specialty);
  return (
    <div className="stack gap-10">
      <div
        className="cover-preview"
        style={currentUrl
          ? { backgroundImage: `url(${currentUrl})` }
          : { background: `radial-gradient(120% 160% at 88% -20%, rgba(255,255,255,.34), rgba(255,255,255,0) 58%), linear-gradient(135deg, ${tone.from}, ${tone.to})` }}
      >
        {currentUrl ? null : (
          <>
            <span className="cover-preview-mark" aria-hidden="true"><Icon k={subjectIconKey(specialty)} size={40} /></span>
            <span className="cover-hint">ده شكل الغلاف لحد ما ترفع صورة: تدرّج بلون مادتك وأيقونتها.</span>
          </>
        )}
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

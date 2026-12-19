import { requireTeacherArea } from "@/lib/access";
import { planAllows } from "@/lib/plans";
import { redirect } from "next/navigation";
import { ownerCourses, ownerLectures, listPresets } from "@/lib/wa-campaign";
import { WaCampaign } from "@/components/WaCampaign";

export const metadata = { title: "حملة واتساب | نِلِمّها" };

export default async function Page() {
  const user = await requireTeacherArea("/app/teacher/whatsapp/send", ["teacher", "teacher_team"]);
  // حملات الواتساب ميزة في الخطة، والقرار بيتقرا في كل طلب.
  if (!planAllows(user.id, "wa_campaigns")) {
    redirect(`/app/teacher/whatsapp?error=${encodeURIComponent("حملات الواتساب مش مفعّلة على حسابك. تواصل مع إدارة المنصة لتفعيلها.")}`);
  }
  const kind = "teacher" as const;
  const courses = ownerCourses(user.id, kind);
  const lectures = courses.flatMap((c) =>
    ownerLectures(user.id, kind, c.id).map((l) => ({ ...l, course_id: c.id })));
  return (
    <div className="page">
      <header className="page-head">
        <h1>حملة واتساب</h1>
        <p className="small muted">تختار الطلاب، تكتب الرسالة مرة، وتفتح واتساب لكل واحد بضغطة — والقائمة بتحفظ مين اتبعت له.</p>
      </header>
      <WaCampaign kind={kind} courses={courses} lectures={lectures} presets={listPresets(user.id)} />
    </div>
  );
}

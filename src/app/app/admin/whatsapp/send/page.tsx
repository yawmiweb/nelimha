import { requireAdminArea } from "@/lib/access";
import { ownerCourses, ownerLectures, listPresets } from "@/lib/wa-campaign";
import { WaCampaign } from "@/components/WaCampaign";

export const metadata = { title: "حملة واتساب | نِلِمّها" };

export default async function Page() {
  const user = await requireAdminArea("/app/admin/whatsapp/send", ["admin"]);
  const kind = "admin" as const;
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

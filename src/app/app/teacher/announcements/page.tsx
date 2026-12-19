import { requireTeacherArea } from "@/lib/access";
import { listAnnouncements } from "@/lib/announcements";
import { all } from "@/lib/db";
import { AnnouncementComposer } from "@/components/AnnouncementComposer";

export const metadata = { title: "إعلاناتي | نِلِمّها" };

export default async function TeacherAnnouncements() {
  const user = await requireTeacherArea("/app/teacher/announcements", ["teacher", "teacher_team", "admin"]);
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  return (
    <div className="page">
      <header className="page-head">
        <h1>إعلاناتي</h1>
        <p className="small muted">إعلان يظهر لطلاب كورساتك جوه التطبيق.</p>
      </header>
      <AnnouncementComposer ownerKind="teacher" courses={courses} list={listAnnouncements(user.id)} />
    </div>
  );
}

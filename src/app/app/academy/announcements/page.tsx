import { requireUser } from "@/lib/access";
import { listAnnouncements } from "@/lib/announcements";
import { all } from "@/lib/db";
import { AnnouncementComposer } from "@/components/AnnouncementComposer";

export const metadata = { title: "إعلانات الأكاديمية | نِلِمّها" };

export default async function AcademyAnnouncements() {
  const user = await requireUser("/app/academy/announcements");
  const courses = all<any>(`SELECT id, title FROM courses WHERE academy_user_id = ? ORDER BY created_at DESC`, user.id);
  return (
    <div className="page">
      <header className="page-head">
        <h1>إعلانات الأكاديمية</h1>
        <p className="small muted">إعلان يظهر لطلاب كورسات الأكاديمية جوه التطبيق.</p>
      </header>
      <AnnouncementComposer ownerKind="academy" courses={courses} list={listAnnouncements(user.id)} />
    </div>
  );
}

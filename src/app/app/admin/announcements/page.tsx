import { requireRoles } from "@/lib/access";
import { listAnnouncements } from "@/lib/announcements";
import { systems, grades } from "@/lib/catalog";
import { AnnouncementComposer } from "@/components/AnnouncementComposer";

export const metadata = { title: "الإعلانات | نِلِمّها" };

export default async function AdminAnnouncements() {
  const user = await requireRoles(["admin", "support"], "/app/admin/announcements");
  const list = listAnnouncements(user.id);
  return (
    <div className="page">
      <header className="page-head">
        <h1>الإعلانات</h1>
        <p className="small muted">إعلان بيوصل لكل المنصة أو لناس محددة، جوه التطبيق أو بره.</p>
      </header>
      <AnnouncementComposer ownerKind="admin" systems={systems()} grades={grades()} list={list} />
    </div>
  );
}

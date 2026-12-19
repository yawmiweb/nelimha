import { requireAdminArea } from "@/lib/access";
import { all } from "@/lib/db";
import { getConnection, listTemplates, listAutomations, listLog, killSwitchOn } from "@/lib/whatsapp-store";
import { WhatsAppStudio } from "@/components/WhatsAppStudio";
import { buildQueue, queueCounts } from "@/lib/wa-sender";

export const metadata = { title: "واتساب المنصة | نِلِمّها" };

export default async function AdminWhatsApp() {
  const user = await requireAdminArea("/app/admin/whatsapp", ["admin"]);
  const students = all<any>(
    `SELECT u.id, u.full_name, u.phone FROM users u
     JOIN user_roles r ON r.user_id = u.id AND r.role = 'student'
     ORDER BY u.full_name LIMIT 200`);
  return (
    <div className="page">
      <header className="page-head">
        <h1>واتساب المنصة</h1>
        <p className="small muted">رسائل المنصة الرسمية، ومفتاح إيقاف لكل رسائل واتساب لو حصلت مشكلة.</p>
      </header>
      <WhatsAppStudio
        kind="admin"
        ownerName={user.full_name}
        connection={getConnection(user.id) ?? null}
        templates={listTemplates(user.id)}
        automations={listAutomations(user.id)}
        log={listLog(user.id)}
        kill={killSwitchOn()}
        students={students}
        courses={[]}
        queue={buildQueue(user.id, "admin")}
        queueInfo={queueCounts(user.id, "admin")}
      />
    </div>
  );
}

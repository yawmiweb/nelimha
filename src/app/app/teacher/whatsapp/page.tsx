import { requireRoles } from "@/lib/access";
import { all } from "@/lib/db";
import { getConnection, listTemplates, listAutomations, listLog, killSwitchOn } from "@/lib/whatsapp-store";
import { WhatsAppStudio } from "@/components/WhatsAppStudio";
import { buildQueue, queueCounts } from "@/lib/wa-sender";
import { Alert } from "@/components/ui";

export const metadata = { title: "واتساب | نِلِمّها" };

export default async function TeacherWhatsApp({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const user = await requireRoles(["teacher", "teacher_team", "admin"], "/app/teacher/whatsapp");
  const courses = all<any>(`SELECT id, title FROM courses WHERE teacher_user_id = ? ORDER BY created_at DESC`, user.id);
  const students = all<any>(
    `SELECT DISTINCT u.id, u.full_name, u.phone FROM enrollments e
     JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.student_user_id
     WHERE c.teacher_user_id = ? ORDER BY u.full_name LIMIT 200`, user.id);
  return (
    <div className="page">
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="warn">{sp.error}</Alert></div> : null}
      <header className="page-head">
        <h1>واتساب</h1>
        <p className="small muted">رسايل المتابعة لطلابك: تكتبها مرة، وتربطها بميعاد، وتخرج من واتسابك بضغطة.</p>
      </header>
      <WhatsAppStudio
        kind="teacher"
        ownerName={user.full_name}
        connection={getConnection(user.id) ?? null}
        templates={listTemplates(user.id)}
        automations={listAutomations(user.id)}
        log={listLog(user.id)}
        kill={killSwitchOn()}
        students={students}
        courses={courses}
        queue={buildQueue(user.id, "teacher")}
        queueInfo={queueCounts(user.id, "teacher")}
      />
    </div>
  );
}

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/access";

export default async function AppIndex() {
  const user = await requireUser("/app");
  const map: Record<string, string> = {
    admin: "/app/admin", support: "/app/admin/tickets", teacher: "/app/teacher",
    teacher_team: "/app/teacher", academy: "/app/academy", parent: "/app/parent", student: "/app/student",
  };
  redirect(map[user.primary_role] ?? "/app/student");
}

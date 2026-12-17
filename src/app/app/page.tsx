import { redirect } from "next/navigation";
import { requireUser } from "@/lib/access";
import { hasRole } from "@/lib/auth";

/**
 * الصفحة الرئيسية للـ app: كل دور بيروح لبيته.
 * الترتيب مقصود: أي دور بيشتغل في منطقة الإدارة يروح لها،
 * ومحدش بيرجع للواجهة الطلابية إلا لو هو طالب فعلًا.
 */
export default async function AppIndex() {
  const user = await requireUser("/app");
  if (user.primary_role === "academy") redirect("/app/retired");
  if (user.primary_role === "freelancer") redirect("/app/retired");

  if (hasRole(user, "admin")) redirect("/app/admin");
  if (hasRole(user, "support")) redirect("/app/admin/tickets");
  if (hasRole(user, "teacher", "teacher_team")) redirect("/app/teacher");
  if (hasRole(user, "parent")) redirect("/app/parent");
  redirect("/app/student");
}

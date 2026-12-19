import { redirect } from "next/navigation";
import { requireUser } from "@/lib/access";
import { hasRole } from "@/lib/auth";
import { adminHomeFor, teacherHomeFor } from "@/lib/team";

/**
 * الصفحة الرئيسية للـ app: كل دور بيروح لبيته.
 * الترتيب مقصود: أي دور بيشتغل في منطقة الإدارة يروح لها،
 * ومحدش بيرجع للواجهة الطلابية إلا لو هو طالب فعلًا.
 */
export default async function AppIndex() {
  const user = await requireUser("/app");
  if (user.primary_role === "academy") redirect("/app/retired");
  if (user.primary_role === "freelancer") redirect("/app/freelancer");

  // الحساب الإداري الفرعي بيروح لأول صفحة في تخصصه، مش للوحة الإدارة الكاملة.
  if (user.primary_role === "admin") redirect(adminHomeFor(user));
  if (hasRole(user, "support")) redirect("/app/admin/tickets");
  // عضو فريق المدرس بيروح لأول صفحة في تخصصه، مش للوحة المدرس الكاملة.
  if (user.primary_role === "teacher_team") redirect(teacherHomeFor(user));
  if (hasRole(user, "teacher")) redirect("/app/teacher");
  if (hasRole(user, "parent")) redirect("/app/parent");
  redirect("/app/student");
}

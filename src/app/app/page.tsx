import { redirect } from "next/navigation";
import { requireUser } from "@/lib/access";
import { hasRole } from "@/lib/auth";
import { adminHomeFor, teacherAllowedPaths, teacherHomeFor } from "@/lib/team";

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
  // الشرط على العضوية نفسها مش على الدور الأساسي: حساب عنده teacher_team + teacher
  // كان بيروح للوحة المدرس الكاملة ويقع في 404.
  if (teacherAllowedPaths(user)) redirect(teacherHomeFor(user));
  if (hasRole(user, "teacher")) redirect("/app/teacher");
  if (hasRole(user, "parent")) redirect("/app/parent");
  redirect("/app/student");
}

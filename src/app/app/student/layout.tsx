import { requireRoles } from "@/lib/access";

/**
 * منطقة الطالب للطلاب بس: أي حساب من غير دور student بيتقفل هنا قبل ما يشوف
 * أي صفحة جوّه. الحساب اللي مالوش أي دور بيروح /no-access من requireRoles.
 */
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireRoles(["student"], "/app/student");
  return <>{children}</>;
}

import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireUser } from "@/lib/access";
import { adminAllowedPaths, adminHomeFor } from "@/lib/team";
import { pathAllowed } from "@/lib/specialties";

/**
 * حارس منطقة الإدارة: الأدمن وفريق الدعم بس. الحساب الإداري الفرعي بيفتح
 * صفحات تخصصه بس، وأي صفحة تانية 404.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/app/admin");
  const roles = user.roles.map((r) => r.role as string);
  if (!roles.some((r) => ["admin", "support"].includes(r))) notFound();
  const allowed = adminAllowedPaths(user);
  if (allowed) {
    const pathname = (await headers()).get("x-pathname") ?? "";
    if (pathname && !pathAllowed(pathname, allowed)) {
      // لوحة الإدارة نفسها مش صفحة للحساب الإداري الفرعي: بنوديه لتخصصه بدل 404.
      if ((pathname.split("?")[0].replace(/\/+$/, "") || "/") === "/app/admin") redirect(adminHomeFor(user));
      notFound();
    }
  }
  return <>{children}</>;
}

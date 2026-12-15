"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionUser, type Role } from "@/lib/auth";

const HOME: Record<string, string> = {
  admin: "/app/admin",
  support: "/app/admin/tickets",
  teacher: "/app/teacher",
  teacher_team: "/app/teacher",
  academy: "/app/academy",
  parent: "/app/parent",
  student: "/app/student",
};

export async function switchRoleAction(formData: FormData) {
  const role = String(formData.get("role") ?? "") as Role;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.roles.some((r) => r.role === role)) redirect("/app");
  const jar = await cookies();
  jar.set("nelimha_active_role", role, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
  redirect(HOME[role] ?? "/app");
}

"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { id, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";

export async function addBranchAction(formData: FormData) {
  const user = await requireRoles(["academy"], "/app/academy/branches");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/app/academy/branches?error=" + encodeURIComponent("اكتب اسم الفرع"));
  run(`INSERT INTO academy_branches (id, academy_user_id, name, address, phone, created_at) VALUES (?,?,?,?,?,?)`,
    id("br"), user.id, name, String(formData.get("address") ?? ""), String(formData.get("phone") ?? ""), nowIso());
  audit(user.id, "academy.branch_add", "academy", user.id, { name });
  revalidatePath("/app/academy/branches");
  redirect("/app/academy/branches?saved=1");
}

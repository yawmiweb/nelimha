"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { requestStorage } from "@/lib/storage";

export async function requestStorageAction(formData: FormData) {
  const user = await requireRoles(["teacher"], "/app/teacher/storage");
  const planId = String(formData.get("planId") ?? "");
  if (!planId) redirect("/app/teacher/storage?error=" + encodeURIComponent("اختار الباقة الأول."));
  const res = requestStorage(user.id, planId, "new");
  revalidatePath("/app/teacher/storage");
  if (!res.ok) redirect("/app/teacher/storage?error=" + encodeURIComponent(res.error));
  redirect("/app/teacher/storage?saved=1");
}

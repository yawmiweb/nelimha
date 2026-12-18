"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { requestStorage } from "@/lib/storage";
import { requestKeywords } from "@/lib/search-visibility";

export async function requestStorageAction(formData: FormData) {
  const user = await requireRoles(["teacher"], "/app/teacher/storage");
  const planId = String(formData.get("planId") ?? "");
  const kind = String(formData.get("kind") ?? "new") === "renew" ? "renew" : "new";
  const res = requestStorage(user.id, planId, kind);
  revalidatePath("/app/teacher/storage");
  if (!res.ok) redirect("/app/teacher/storage?error=" + encodeURIComponent(res.error));
  redirect("/app/teacher/storage?saved=1");
}

export async function requestSearchPriorityAction(formData: FormData) {
  const user = await requireRoles(["teacher"], "/app/teacher/storage");
  const username = String(formData.get("username") ?? "");
  const keywords = String(formData.get("keywords") ?? "");
  const res = requestKeywords(user.id, username, keywords);
  revalidatePath("/app/teacher/storage");
  if (!res.ok) redirect("/app/teacher/storage?error=" + encodeURIComponent(res.error));
  redirect("/app/teacher/storage?saved=1");
}

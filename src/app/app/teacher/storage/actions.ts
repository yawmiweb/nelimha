"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { requestStorage } from "@/lib/storage";

export async function requestStorageAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/storage", ["teacher"]);
  const planId = String(formData.get("planId") ?? "");
  if (!planId) redirect("/app/teacher/storage?error=" + encodeURIComponent("اختار الباقة الأول."));
  const res = requestStorage(user.id, planId, "new");
  revalidatePath("/app/teacher/storage");
  if (!res.ok) redirect("/app/teacher/storage?error=" + encodeURIComponent(res.error));
  redirect("/app/teacher/storage?saved=1");
}

/** طلب مستوى خدمة رسايل — بيتحوّل لاشتراك بقرار الإدارة. */
export async function requestServiceAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/storage", ["teacher"]);
  const levelKey = String(formData.get("levelKey") ?? "");
  if (!levelKey) redirect("/app/teacher/storage?error=" + encodeURIComponent("اختار المستوى الأول."));
  const { requestService, teacherService } = await import("@/lib/wa-service");
  const mine = teacherService(user.id);
  const res = requestService(user.id, levelKey, mine ? "renew" : "new");
  revalidatePath("/app/teacher/storage");
  if (!res.ok) redirect("/app/teacher/storage?error=" + encodeURIComponent(res.error));
  redirect("/app/teacher/storage?saved=1");
}

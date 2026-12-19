"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { approveServiceRequest, pauseService, rejectServiceRequest, resumeService, saveLevelPrice, setTeacherService } from "@/lib/wa-service";

const BACK = "/app/admin/wa-service";

/** اعتماد طلب: بيفعّل المستوى على المدرس وبيسجل مستحق عليه. */
export async function approveServiceRequestAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const requestId = String(formData.get("requestId") ?? "");
  const months = Number(String(formData.get("months") ?? "").trim() || 0);
  const res = approveServiceRequest(requestId, admin.id, months > 0 ? months : undefined);
  revalidatePath(BACK);
  if (!res.ok) redirect(`${BACK}?error=${encodeURIComponent(res.error)}`);
  redirect(`${BACK}?saved=1`);
}

export async function rejectServiceRequestAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const res = rejectServiceRequest(requestId, admin.id, note);
  revalidatePath(BACK);
  if (!res.ok) redirect(`${BACK}?error=${encodeURIComponent(res.error)}`);
  redirect(`${BACK}?saved=1`);
}

/** سعر المستوى ومدته — الأرقام من هنا بس، مفيش سعر في الكود. */
export async function saveLevelAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const levelKey = String(formData.get("levelKey") ?? "");
  const pounds = Number(String(formData.get("price") ?? "").replace(/[^\d.]/g, ""));
  const months = Number(String(formData.get("months") ?? "").trim() || 1);
  const isActive = String(formData.get("isActive") ?? "") === "1";
  const res = saveLevelPrice(levelKey, Math.round((Number.isFinite(pounds) ? pounds : 0) * 100), months, isActive, admin.id);
  revalidatePath(BACK);
  if (!res.ok) redirect(`${BACK}?error=${encodeURIComponent(res.error)}`);
  redirect(`${BACK}?saved=1`);
}

/** تفعيل أو ترقية أو تجديد مستوى مدرس يدويًا. */
export async function setTeacherLevelAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const teacherId = String(formData.get("teacherId") ?? "");
  const levelKey = String(formData.get("levelKey") ?? "");
  const months = Number(String(formData.get("months") ?? "").trim() || 1);
  if (!teacherId || !levelKey) redirect(`${BACK}?error=${encodeURIComponent("اختار المدرس والمستوى.")}`);
  const res = setTeacherService({ teacherUserId: teacherId, levelKey, months, adminId: admin.id, note: "تفعيل يدوي" });
  revalidatePath(BACK);
  if (!res.ok) redirect(`${BACK}?error=${encodeURIComponent(res.error)}`);
  redirect(`${BACK}?saved=1`);
}

export async function pauseServiceAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const teacherId = String(formData.get("teacherId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (teacherId) pauseService(teacherId, admin.id, note);
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function resumeServiceAction(formData: FormData) {
  const admin = await requireAdminArea(BACK, ["admin"]);
  const teacherId = String(formData.get("teacherId") ?? "");
  if (teacherId) resumeService(teacherId, admin.id);
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

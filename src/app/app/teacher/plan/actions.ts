"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { openPlanRequest } from "@/lib/plans";

export async function requestPlanAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/plan", ["teacher"]);
  const planId = String(formData.get("planId") ?? "");
  if (!planId) redirect("/app/teacher/plan?error=" + encodeURIComponent("اختار الخطة الأول."));
  openPlanRequest(user.id, planId);
  revalidatePath("/app/teacher/plan");
  redirect("/app/teacher/plan?sent=1");
}

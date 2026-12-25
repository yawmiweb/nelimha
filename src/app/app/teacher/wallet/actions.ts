"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { setResult } from "@/lib/result-flash";
import { upsertMethod, deleteMethod, approveTopup, rejectTopup, confirmPayout } from "@/lib/wallet";

const P = "/app/teacher/wallet";

export async function saveTeacherMethodAction(formData: FormData) {
  const user = await requireTeacherArea(P, ["teacher", "teacher_team", "admin"]);
  const label = String(formData.get("label") ?? "").trim();
  if (!label) { await setResult("اكتب اسم لطريقة الدفع الأول.", "danger"); redirect(P); }
  upsertMethod({
    owner_kind: "teacher", owner_user_id: user.id, kind: String(formData.get("kind") ?? "other"), label,
    account_value: String(formData.get("account_value") ?? "").trim(),
    instructions: String(formData.get("instructions") ?? "").trim(), is_active: 1,
  });
  revalidatePath(P); await setResult("طريقة الدفع اتحفظت."); redirect(P);
}

export async function deleteTeacherMethodAction(formData: FormData) {
  const user = await requireTeacherArea(P, ["teacher", "teacher_team", "admin"]);
  deleteMethod(String(formData.get("methodId") ?? ""), user.id);
  revalidatePath(P); await setResult("طريقة الدفع اتشالت."); redirect(P);
}

export async function teacherApproveTopupAction(formData: FormData) {
  const user = await requireTeacherArea(P, ["teacher", "teacher_team", "admin"]);
  approveTopup(String(formData.get("topupId") ?? ""), user.id);
  revalidatePath(P); await setResult("الشحن اتأكد والرصيد اتحدّث."); redirect(P);
}

export async function teacherRejectTopupAction(formData: FormData) {
  const user = await requireTeacherArea(P, ["teacher", "teacher_team", "admin"]);
  rejectTopup(String(formData.get("topupId") ?? ""), user.id, String(formData.get("reason") ?? ""));
  revalidatePath(P); await setResult("طلب الشحن اترفض، والسبب اتسجل.", "warn"); redirect(P);
}

export async function confirmPayoutAction(formData: FormData) {
  const user = await requireTeacherArea(P, ["teacher", "teacher_team", "admin"]);
  confirmPayout(String(formData.get("payoutId") ?? ""), user.id);
  revalidatePath(P); await setResult("التحويل اتأكد."); redirect(P);
}

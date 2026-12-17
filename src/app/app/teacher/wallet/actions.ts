"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { upsertMethod, deleteMethod, approveTopup, rejectTopup, confirmPayout } from "@/lib/wallet";

const P = "/app/teacher/wallet";

export async function saveTeacherMethodAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team", "admin"], P);
  const label = String(formData.get("label") ?? "").trim();
  if (!label) redirect(P);
  upsertMethod({
    owner_kind: "teacher", owner_user_id: user.id, kind: String(formData.get("kind") ?? "other"), label,
    account_value: String(formData.get("account_value") ?? "").trim(),
    instructions: String(formData.get("instructions") ?? "").trim(), is_active: 1,
  });
  revalidatePath(P); redirect(P);
}

export async function deleteTeacherMethodAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team", "admin"], P);
  deleteMethod(String(formData.get("methodId") ?? ""), user.id);
  revalidatePath(P); redirect(P);
}

export async function teacherApproveTopupAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team", "admin"], P);
  approveTopup(String(formData.get("topupId") ?? ""), user.id);
  revalidatePath(P); redirect(P);
}

export async function teacherRejectTopupAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team", "admin"], P);
  rejectTopup(String(formData.get("topupId") ?? ""), user.id, String(formData.get("reason") ?? ""));
  revalidatePath(P); redirect(P);
}

export async function confirmPayoutAction(formData: FormData) {
  const user = await requireRoles(["teacher", "teacher_team", "admin"], P);
  confirmPayout(String(formData.get("payoutId") ?? ""), user.id);
  revalidatePath(P); redirect(P);
}

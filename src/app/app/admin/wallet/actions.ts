"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import {
  approveTopup, rejectTopup, upsertMethod, deleteMethod, setMoneySetting,
  setTeacherMoney, recordPayout, MONEY_DEFAULTS,
} from "@/lib/wallet";

const P = "/app/admin/wallet";

export async function approveTopupAction(formData: FormData) {
  const user = await requireUser(P);
  approveTopup(String(formData.get("topupId") ?? ""), user.id);
  revalidatePath(P);
  redirect(P);
}

export async function rejectTopupAction(formData: FormData) {
  const user = await requireUser(P);
  rejectTopup(String(formData.get("topupId") ?? ""), user.id, String(formData.get("reason") ?? ""));
  revalidatePath(P);
  redirect(P);
}

export async function saveMethodAction(formData: FormData) {
  await requireUser(P);
  const label = String(formData.get("label") ?? "").trim();
  const kind = String(formData.get("kind") ?? "other");
  if (!label) redirect(P);
  upsertMethod({
    owner_kind: "platform", owner_user_id: null, kind, label,
    account_value: String(formData.get("account_value") ?? "").trim(),
    instructions: String(formData.get("instructions") ?? "").trim(),
    is_active: 1,
  });
  revalidatePath(P);
  redirect(P);
}

export async function deleteMethodAction(formData: FormData) {
  await requireUser(P);
  deleteMethod(String(formData.get("methodId") ?? ""), null);
  revalidatePath(P);
  redirect(P);
}

export async function saveMoneySettingsAction(formData: FormData) {
  await requireUser(P);
  for (const key of Object.keys(MONEY_DEFAULTS) as (keyof typeof MONEY_DEFAULTS)[]) {
    const raw = formData.get(key);
    if (raw !== null && String(raw).trim() !== "") setMoneySetting(key, Number(raw));
  }
  revalidatePath(P);
  redirect(P);
}

export async function saveTeacherMoneyAction(formData: FormData) {
  await requireUser(P);
  const userId = String(formData.get("userId") ?? "");
  const rate = formData.get("commission_rate");
  const plan = String(formData.get("plan") ?? "");
  if (userId) {
    setTeacherMoney(userId, {
      commission_rate: rate !== null && String(rate).trim() !== "" ? Number(rate) : null,
      plan: plan || null,
    });
  }
  revalidatePath(P);
  redirect(P);
}

export async function payoutAction(formData: FormData) {
  const user = await requireUser(P);
  const ownerId = String(formData.get("ownerId") ?? "");
  const amount = Math.round(Number(String(formData.get("amount") ?? "0")) * 100);
  if (ownerId && amount > 0) {
    recordPayout(ownerId, amount, String(formData.get("method") ?? ""), String(formData.get("reference") ?? ""), user.id, String(formData.get("note") ?? ""));
  }
  revalidatePath(P);
  redirect(P);
}

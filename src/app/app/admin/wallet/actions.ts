"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { audit } from "@/lib/system";
import {
  approveTopup, rejectTopup, upsertMethod, deleteMethod, setMoneySetting,
  setTeacherMoney, settlePayout, setPayoutDay, MONEY_DEFAULTS,
} from "@/lib/wallet";

const P = "/app/admin/wallet";

/** صفحة «فلوس مستنية» بتستخدم نفس الأكشن، فبترجع لنفسها بدل ما تودّي المستخدم لمحفظة الأدمن. */
function backTo(formData: FormData) {
  return String(formData.get("returnTo") ?? "") === "/app/admin/money" ? "/app/admin/money" : P;
}

export async function approveTopupAction(formData: FormData) {
  const user = await requireAdminArea(P, ["admin"]);
  const topupId = String(formData.get("topupId") ?? "");
  const res = approveTopup(topupId, user.id);
  // شحن محفظة = حركة فلوس: لازم تتحط في سجل التدقيق باسم اللي اعتمدها.
  audit(user.id, "wallet.topup_approve", "wallet_topup", topupId, { ok: res.ok });
  const to = backTo(formData);
  revalidatePath(P);
  revalidatePath(to);
  redirect(to);
}

export async function rejectTopupAction(formData: FormData) {
  const user = await requireAdminArea(P, ["admin"]);
  const rejectedId = String(formData.get("topupId") ?? "");
  const reason = String(formData.get("reason") ?? "");
  rejectTopup(rejectedId, user.id, reason);
  audit(user.id, "wallet.topup_reject", "wallet_topup", rejectedId, { reason });
  const to = backTo(formData);
  revalidatePath(P);
  revalidatePath(to);
  redirect(to);
}

export async function saveMethodAction(formData: FormData) {
  await requireAdminArea(P, ["admin"]);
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
  await requireAdminArea(P, ["admin"]);
  deleteMethod(String(formData.get("methodId") ?? ""), null);
  revalidatePath(P);
  redirect(P);
}

export async function saveMoneySettingsAction(formData: FormData) {
  await requireAdminArea(P, ["admin"]);
  // الخانة معروضة بالجنيه والتخزين بالقروش: من غير الضرب في 100، كل حفظ كان بيقسم الرقم على 100.
  const AMOUNT_KEYS = ["direct_monthly_cents"];
  for (const key of Object.keys(MONEY_DEFAULTS) as (keyof typeof MONEY_DEFAULTS)[]) {
    const raw = formData.get(key);
    if (raw !== null && String(raw).trim() !== "") {
      const n = Number(raw);
      setMoneySetting(key, AMOUNT_KEYS.includes(String(key)) ? Math.round(n * 100) : n);
    }
  }
  revalidatePath(P);
  redirect(P);
}

export async function saveTeacherMoneyAction(formData: FormData) {
  await requireAdminArea(P, ["admin"]);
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
  const user = await requireAdminArea(P, ["admin"]);
  const ownerId = String(formData.get("ownerId") ?? "");
  const deduction = Math.round(Number(String(formData.get("deduction") ?? "0")) * 100);
  if (ownerId) {
    settlePayout({
      ownerId, deductionCents: deduction,
      method: String(formData.get("method") ?? ""), reference: String(formData.get("reference") ?? ""),
      actorId: user.id, note: String(formData.get("note") ?? ""),
    });
  }
  revalidatePath(P);
  redirect(P);
}

export async function savePayoutDayAction(formData: FormData) {
  await requireAdminArea(P, ["admin"]);
  const day = Number(String(formData.get("payout_day") ?? "1"));
  if (Number.isFinite(day)) setPayoutDay(day);
  revalidatePath(P);
  redirect(P);
}

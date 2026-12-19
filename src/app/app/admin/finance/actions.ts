"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { id, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";

/** تسجيل مصروف فعلي للمنصة (فاتورة استضافة/رسائل…) — بيدخل في حساب الربح. */
export async function addExpenseAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/finance", ["admin"]);
  const label = String(formData.get("label") ?? "").trim();
  const amount = Math.round(Number(formData.get("amount") ?? 0)) * 100;
  const spentAt = String(formData.get("spentAt") ?? "") || nowIso().slice(0, 10);
  const provider = String(formData.get("provider") ?? "") || null;
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!label || amount <= 0) redirect("/app/admin/finance?error=" + encodeURIComponent("اكتب اسم المصروف ومبلغ أكبر من صفر"));
  const expenseId = id("pexp");
  run(`INSERT INTO platform_expenses (id, label, amount_cents, provider_key, spent_at, note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)`,
    expenseId, label, amount, provider, spentAt, note, user.id, nowIso());
  audit(user.id, "platform_expense.add", "platform_expenses", expenseId, { label, amount });
  revalidatePath("/app/admin/finance");
  redirect("/app/admin/finance?saved=1");
}

"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { id, nowIso, run, get } from "@/lib/db";
import { FEATURES, getPlan, grantPlan, removePlan } from "@/lib/plans";
import { decideKeywords } from "@/lib/search-visibility";
import { audit, notify } from "@/lib/system";

function back(msg: string, kind: "saved" | "error" = "saved"): never {
  redirect(`/app/admin/plans?${kind}=${encodeURIComponent(msg)}`);
}

function num(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s.replace(/[0-9]/g, (d) => String("0123456789".indexOf(d))));
  return Number.isFinite(n) ? n : null;
}

export async function savePlanAction(formData: FormData) {
  await requireRoles(["admin"], "/app/admin/plans");
  const planId = String(formData.get("planId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) back("اسم الخطة مطلوب", "error");
  const price = num(formData.get("price")) ?? 0;
  const monthsRaw = String(formData.get("months") ?? "forever");
  const days = monthsRaw === "forever" ? null : (num(monthsRaw) ?? 1) * 30;
  const courses = num(formData.get("courses"));
  const students = num(formData.get("students"));
  const storage = num(formData.get("storage"));
  const waMessages = num(formData.get("waMessages"));
  const note = String(formData.get("note") ?? "").trim() || null;
  const isActive = formData.get("active") ? 1 : 0;
  const searchPriority = formData.get("searchPriority") ? 1 : 0;
  const rawDiscount = num(formData.get("discount")) ?? 0;
  const discount = Math.min(99, Math.max(0, Math.round(rawDiscount)));
  const coverKey = String(formData.get("cover") ?? "none");
  const now = nowIso();
  let targetId = planId;
  let wrote = 1;
  if (planId) {
    wrote = run(`UPDATE plans SET name_ar = ?, price_cents = ?, duration_days = ?, course_limit = ?, student_limit = ?,
                    storage_gb = ?, whatsapp_messages = ?, domain_included = ?, note = ?, is_active = ?, discount_pct = ?,
                    cover_key = ?, updated_at = ? WHERE id = ?`,
      name, Math.round(price * 100), days, courses, students, storage ?? 0, waMessages ?? 0, searchPriority, note,
      isActive, discount, coverKey, now, planId).changes;
  } else {
    targetId = id("plan");
    const pos = Number(get<{ p: number }>(`SELECT COALESCE(MAX(position), 0) + 1 AS p FROM plans`)?.p ?? 1);
    run(`INSERT INTO plans (id, name_ar, price_cents, duration_days, course_limit, student_limit, storage_gb,
             whatsapp_messages, domain_included, note, is_active, discount_pct, cover_key, position, plan_kind, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,'teacher',?,?)`,
      targetId, name, Math.round(price * 100), days, courses, students, storage ?? 0, waMessages ?? 0, searchPriority, note,
      isActive, discount, coverKey, pos, now, now);
  }
  for (const f of FEATURES) {
    const on = formData.get(`feat_${f.key}`) ? 1 : 0;
    run(`INSERT OR REPLACE INTO plan_features (plan_id, feature_key, is_on) VALUES (?,?,?)`, targetId, f.key, on);
  }
  revalidatePath("/app/admin/plans");
  if (planId && wrote === 0) back("مفيش تغيير اتحفظ — راجع البيانات", "error");
  back(planId ? "تم تعديل الخطة." : "تم إنشاء الخطة.");
}

export async function deletePlanAction(formData: FormData) {
  await requireRoles(["admin"], "/app/admin/plans");
  const planId = String(formData.get("planId") ?? "");
  const plan = getPlan(planId);
  if (!plan) back("الخطة مش موجودة", "error");
  const inUse = get<{ c: number }>(`SELECT COUNT(*) AS c FROM teacher_subscriptions WHERE plan_id = ? AND status = 'active'`, planId);
  if (Number(inUse?.c ?? 0) > 0) back("في مدرسين على الخطة دي. شيلها منهم الأول أو أخفيها.", "error");
  run(`DELETE FROM plan_features WHERE plan_id = ?`, planId);
  run(`DELETE FROM plans WHERE id = ?`, planId);
  revalidatePath("/app/admin/plans");
  back("تم مسح الخطة.");
}

export async function grantPlanAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/plans");
  const teacherUserId = String(formData.get("teacherUserId") ?? "").trim();
  const planId = String(formData.get("planId") ?? "").trim();
  if (!teacherUserId || !planId) back("اختار المدرس والخطة", "error");
  const daysRaw = String(formData.get("days") ?? "").trim();
  // فاضي = مدة الخطة نفسها (مش استثناء)
  const planDays = get<{ d: number | null }>(`SELECT duration_days AS d FROM plans WHERE id = ?`, planId)?.d ?? null;
  const days = daysRaw === "" ? planDays : daysRaw === "forever" ? null : num(daysRaw);
  grantPlan({ teacherUserId, planId, durationDays: days, grantedBy: user.id });
  const requestId = String(formData.get("requestId") ?? "").trim();
  if (requestId) {
    run(`UPDATE plan_requests SET status = 'done', handled_by = ?, handled_at = ? WHERE id = ?`, user.id, nowIso(), requestId);
  }
  revalidatePath("/app/admin/plans");
  back("تم تفعيل الخطة.");
}

export async function removePlanAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/plans");
  const teacherUserId = String(formData.get("teacherUserId") ?? "").trim();
  if (!teacherUserId) back("اختار المدرس", "error");
  removePlan(teacherUserId, user.id);
  revalidatePath("/app/admin/plans");
  back("تم شيل الخطة. المدرس رجع لحدود المجانية.");
}

export async function rejectPlanRequestAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/plans");
  const requestId = String(formData.get("requestId") ?? "").trim();
  if (!requestId) back("الطلب مش موجود", "error");
  run(`UPDATE plan_requests SET status = 'rejected', handled_by = ?, handled_at = ? WHERE id = ?`, user.id, nowIso(), requestId);
  revalidatePath("/app/admin/plans");
  back("تم رفض الطلب.");
}

/** اعتماد أولوية الظهور — من نفس صفحة الخطط، مفيش صفحة منفصلة. */
export async function searchPriorityAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/plans");
  const teacherId = String(formData.get("teacherId") ?? "");
  const decision = String(formData.get("decision") ?? "active") === "rejected" ? "rejected" : "active";
  const keywords = String(formData.get("keywords") ?? "");
  const note = String(formData.get("note") ?? "");
  const res = decideKeywords(teacherId, decision, user.id, keywords, note);
  if (!res.ok) back(res.error, "error");
  audit(user.id, decision === "active" ? "search_priority.approve" : "search_priority.reject", "user", teacherId, { keywords });
  notify(teacherId, "approval",
    decision === "active" ? "أولوية الظهور اتفعّلت" : "طلب أولوية الظهور اترفض",
    decision === "active" ? `كلماتك: ${keywords}` : note || "تواصل مع الدعم للتفاصيل",
    "/app/teacher/storage");
  revalidatePath("/app/teacher/storage");
  revalidatePath("/courses");
  back("اتحفظ.");
}

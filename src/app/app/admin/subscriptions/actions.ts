"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { get, id, nowIso, run } from "@/lib/db";
import { PAY_DETAIL_KEYS, approveStorage, setPaymentMode, setSettingNumber, setSettingText } from "@/lib/storage";
import { getPlan, listPlanRequests, movePlan, nextPlanPosition, savePlanFeatures } from "@/lib/plans";
import { trySaveUpload } from "@/lib/media";
import { grantCredits } from "@/lib/credits";
import { countN } from "@/lib/format";
import { audit, notify } from "@/lib/system";

/** حفظ خطة (جديدة أو تعديل)، كل الأسعار والمدد والمساحات من هنا، مفيش رقم في الكود. */
export async function saveStoragePlanAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const planId = String(formData.get("planId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const cost = Math.round(Number(formData.get("cost") ?? 0)) * 100;
  const margin = Math.round(Number(formData.get("margin") ?? 0)) * 100;
  // سعر البيع بيتحسب، مش مكتوب: تكلفة الفتح + الهامش + (الوحدات × تكلفة الوحدة وهامشها).
  const unitsTotal = Number(formData.get("units") ?? 0) * (Math.round(Number(formData.get("unitCost") ?? 0)) + Math.round(Number(formData.get("unitMargin") ?? 0))) * 100;
  const price = cost + margin + (Number.isFinite(unitsTotal) ? unitsTotal : 0);
  const months = Number(formData.get("months") ?? 0);
  const gb = Number(formData.get("gb") ?? 0);
  const messages = Number(formData.get("messages") ?? 0);
  const domain = formData.get("domain") ? 1 : 0;
  const customName = formData.get("nameinc") ? 1 : 0;
  const rawKind = String(formData.get("kind") ?? "storage");
  const kind = rawKind === "feature" ? "feature" : rawKind === "teacher" ? "teacher" : "storage";
  const featureKey = String(formData.get("featureKey") ?? "") || null;
  // خطة مدرس: السعر والحدود بتتكتب مباشرة، مفيش مساحة ولا مدة تخزين.
  if (kind === "teacher") {
    const tPrice = Math.round(Number(formData.get("tprice") ?? 0)) * 100;
    const courseLimit = String(formData.get("tcourse") ?? "").trim() === "" ? null : Math.max(0, Number(formData.get("tcourse")));
    const studentLimit = String(formData.get("tstudents") ?? "").trim() === "" ? null : Math.max(0, Number(formData.get("tstudents")));
    const days = String(formData.get("tdays") ?? "").trim() === "" ? null : Math.max(0, Number(formData.get("tdays")));
    if (!tPrice && tPrice !== 0) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("سعر الخطة مطلوب"));
    const newId = id("pln");
    run(`INSERT INTO plans (id, name_ar, price_cents, cost_cents, margin_cents, duration_days, course_limit, student_limit, is_active, position, note, discount_pct, plan_kind, months, storage_gb, whatsapp_messages, created_at, updated_at)
         VALUES (?,?,?,0,0,?,?,?,1,?,NULL,0,'teacher',0,0,0,?,?)`,
      newId, name, tPrice, days, courseLimit, studentLimit, nextPlanPosition("teacher"), nowIso(), nowIso());
    savePlanFeatures(newId, formData.getAll("features").map(String));
    audit(user.id, "plan.create", "plan", newId, { name, kind: "teacher" });
    revalidatePath("/app/admin/subscriptions");
    revalidatePath("/app/teacher/plan");
    redirect("/app/admin/subscriptions?saved=1");
  }
  const iconKey = String(formData.get("iconKey") ?? "") || null;
  const colorKey = String(formData.get("colorKey") ?? "") || null;
  // ميزة الرسائل: تكلفة الوحدة + هامش الوحدة + عدد الوحدات + صلاحية الرصيد بالأيام.
  const unitCost = Math.round(Number(formData.get("unitCost") ?? 0)) * 100;
  const unitMargin = Math.round(Number(formData.get("unitMargin") ?? 0)) * 100;
  const units = Number(formData.get("units") ?? 0);
  const validityDays = Number(formData.get("validityDays") ?? 0);
  // خطة من غير اسم أو من غير مساحة (وخطة تشغيل من غير مدة) مابتنحفظش.
  // الميزة الإضافية مساحتها صفر بطبيعتها، فشرطها إن ليها ميزة محددة أو وحدات رسائل.
  if (!name.trim()) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("اكتب اسم الخطة"));
  if (kind === "storage" && (!gb || !months)) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("خطة التشغيل لازم مساحة أكبر من صفر ومدة بالشهور"));
  if (kind === "feature" && !featureKey && !messages) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("الميزة الإضافية لازم يكون لها ميزة محددة أو عدد وحدات"));
  if (kind === "storage" && gb <= 0) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("المساحة لازم أكبر من صفر"));
  if (planId) {
    // من صفحة التعديل بس بنغيّر الإظهار؛ فورم الإضافة الجديدة بيسيبها ظاهرة.
    const editMode = formData.get("editMode") ? 1 : 0;
    const active = editMode ? (formData.get("active") ? 1 : 0) : 1;
    run(`UPDATE plans SET name_ar = ?, price_cents = ?, cost_cents = ?, margin_cents = ?, months = ?, storage_gb = ?, whatsapp_messages = ?, domain_included = ?, name_included = ?, plan_kind = ?, feature_key = ?, icon_key = ?, color_key = ?, unit_cost_cents = ?, unit_margin_cents = ?, units_included = ?, validity_days = ?, is_active = ? WHERE id = ?`,
      name, price, cost, margin, months, gb, messages, domain, customName, kind, featureKey, iconKey, colorKey, unitCost, unitMargin, units, validityDays, active, planId);
    audit(user.id, "storage_plan.update", "plan", planId, { name });
  } else {
    const newId = id("pln");
    // الخطة الجديدة بتروح آخر القايمة، مش position = 0 (كانت بتطلع فوق كل الخطط).
    run(`INSERT INTO plans (id, name_ar, price_cents, cost_cents, margin_cents, duration_days, course_limit, student_limit, is_active, position, note, discount_pct, plan_kind, feature_key, icon_key, color_key, months, storage_gb, whatsapp_messages, domain_included, name_included, unit_cost_cents, unit_margin_cents, units_included, validity_days, created_at, updated_at)
         VALUES (?,?,?,?,?,?,NULL,NULL,1,?,NULL,0,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      newId, name, price, cost, margin, months * 30, nextPlanPosition(kind), kind, featureKey, iconKey, colorKey, months, gb, messages, domain, customName, unitCost, unitMargin, units, validityDays, nowIso(), nowIso());
    audit(user.id, "storage_plan.create", "plan", newId, { name });
  }
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher");
  if (planId && formData.get("editMode")) redirect(`/app/admin/subscriptions/plans/${planId}?saved=1`);
  redirect("/app/admin/subscriptions?saved=1");
}

export async function decideStorageAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const requestId = String(formData.get("requestId") ?? "");
  const decision = String(formData.get("decision") ?? "approve");
  const note = String(formData.get("note") ?? "").trim();
  if (decision === "approve") {
    const res = approveStorage(requestId, user.id, note);
    if (!res.ok) redirect("/app/admin/subscriptions?error=" + encodeURIComponent(res.error));
    const req = get<any>(`SELECT teacher_user_id FROM storage_requests WHERE id = ?`, requestId);
    notify(req.teacher_user_id, "approval", "اشتراك التخزين اتفعّل", note || "تقدر ترفع مساحة أكبر من دلوقتي.", "/app/teacher");
  } else {
    // الرفض لازم يبقى معاه سبب: المدرس بيشوف السبب نفسه، مش رسالة عامة.
    if (!note) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("اكتب سبب الرفض، المدرس بيشوفه."));
    run(`UPDATE storage_requests SET status = 'rejected', decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?`,
      user.id, nowIso(), note, requestId);
    const req = get<any>(`SELECT teacher_user_id FROM storage_requests WHERE id = ?`, requestId);
    notify(req.teacher_user_id, "approval", "طلب التخزين اترفض", `سبب الرفض: ${note}`, "/app/teacher/storage");
  }
  revalidatePath("/app/admin/subscriptions");
  redirect(`/app/admin/subscriptions?decided=${decision === "approve" ? "approve" : "reject"}`);
}

/** رصيد مساحة المنصة (اللي اشتريناها مقدمًا)، من لوحة الإدارة. */
export async function savePoolAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const gb = Number(formData.get("poolGb") ?? 0);
  setSettingNumber("storage_pool_gb", gb);
  audit(user.id, "storage_pool.update", "setting", "storage_pool_gb", { gb });
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/admin/storage-stats");
  redirect("/app/admin/subscriptions?saved=1");
}

export async function deleteStoragePlanAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const planId = String(formData.get("planId") ?? "");
  const used = get<any>(`SELECT COUNT(*) AS n FROM teacher_storage WHERE plan_id = ?`, planId);
  if (Number(used?.n ?? 0) > 0) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("الخطة مستخدمة في اشتراك، أوقفها بدل ما تمسحها"));
  run(`UPDATE plans SET is_active = 0 WHERE id = ?`, planId);
  audit(user.id, "storage_plan.disable", "plan", planId, {});
  revalidatePath("/app/admin/subscriptions");
  redirect("/app/admin/subscriptions?saved=1");
}

/** روابط المزودين، بتظهر للأدمن بس جنب الميزات. */
export async function saveProviderLinksAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  for (const key of ["provider_url_whatsapp", "provider_url_sms", "provider_url_hosting"]) {
    const v = String(formData.get(key) ?? "").trim();
    setSettingText(key, v);
  }
  audit(user.id, "provider_links.save", "app_settings", "provider_urls", {});
  revalidatePath("/app/admin/subscriptions");
  redirect("/app/admin/subscriptions?saved=1");
}

/** نمط الدفع: صفحات وأماكن بس، مفيش منطق تحصيل في الكود لسه. */
export async function savePaymentModeAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const mode = setPaymentMode(String(formData.get("mode") ?? "teacher"));
  audit(user.id, "payment_mode.save", "app_settings", mode, { mode });
  revalidatePath("/app/admin/subscriptions");
  redirect("/app/admin/subscriptions?saved=1");
}

/** قرار على طلب خطة مدرس: موافقة تفعّل الخطة، رفض بيسجل السبب. */
export async function decidePlanRequestAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const requestId = String(formData.get("requestId") ?? "");
  const decision = String(formData.get("decision") ?? "") === "approve" ? "approve" : "reject";
  const note = String(formData.get("note") ?? "").trim();
  const { decidePlanRequest } = await import("@/lib/plans");
  const res = decidePlanRequest(requestId, user.id, decision, note || undefined);
  audit(user.id, decision === "approve" ? "plan.approve" : "plan.reject", "plan_request", requestId, { ok: res.ok });
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher/plan");
  redirect("/app/admin/subscriptions?saved=1");
}

/** بيانات تحصيل المنصة: بتظهر للمدرس في صفحة المساحة. */
export async function savePayDetailsAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const saved: Record<string, string> = {};
  for (const d of PAY_DETAIL_KEYS) {
    const value = String(formData.get(d.key) ?? "").trim();
    setSettingText(d.key, value);
    saved[d.key] = value;
  }
  audit(user.id, "pay_details.save", "app_settings", "pay_details", saved);
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher/storage");
  redirect("/app/admin/subscriptions?saved=1");
}

/** غلاف الخطة: صورة مربعة للأدمن، أو شيلها وترجع الأيقونة واللون. */
export async function savePlanCoverAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const planId = String(formData.get("planId") ?? "");
  if (!planId) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("الخطة مش محددة"));
  if (String(formData.get("remove") ?? "") === "1") {
    run(`UPDATE plans SET cover_key = NULL WHERE id = ?`, planId);
    audit(user.id, "storage_plan.cover_remove", "plan", planId, {});
    revalidatePath("/app/admin/subscriptions");
    revalidatePath("/app/teacher");
    redirect("/app/admin/subscriptions?saved=1");
  }
  const file = formData.get("cover");
  const { asset, error } = await trySaveUpload(file instanceof File ? file : null, { ownerId: user.id, policy: "public", kindHint: "image" });
  if (error || !asset) redirect("/app/admin/subscriptions?error=" + encodeURIComponent(error ?? "اختار صورة الأول"));
  run(`UPDATE plans SET cover_key = ? WHERE id = ?`, asset.id, planId);
  audit(user.id, "storage_plan.cover", "plan", planId, { assetId: asset.id });
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher");
  redirect("/app/admin/subscriptions?saved=1");
}

/** قراءة سعر المزود دلوقتي، يدوي، ومابيغيّرش أي سعر. */
export async function checkProviderNowAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const key = String(formData.get("provider") ?? "");
  if (!["whatsapp", "sms", "hosting"].includes(key)) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("مزود غير معروف"));
  const { checkProvider } = await import("@/lib/provider-price");
  const res = await checkProvider(key as any);
  audit(user.id, "provider_price.check", "app_settings", key, { status: res.status, price: res.price, diff: res.diff });
  revalidatePath("/app/admin/subscriptions");
  redirect("/app/admin/subscriptions?saved=1");
}

/** تطبيق سعر الأساس على خطة، بقرار الأدمن بس، مفيش تغيير تلقائي. */
export async function applyBasePriceAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const planId = String(formData.get("planId") ?? "");
  const cents = Math.round(Number(formData.get("base") ?? 0)) * 100;
  const { applyBasePrice } = await import("@/lib/provider-price");
  const res = applyBasePrice(planId, cents, user.id);
  if (!res.ok) redirect("/app/admin/subscriptions?error=" + encodeURIComponent(res.error));
  audit(user.id, "provider_price.apply", "plan", planId, { cents });
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher");
  redirect("/app/admin/subscriptions?saved=1");
}

/** سعر بديل يدوي لمزود، بيتسجل مين دخّله وامتى، ومابيغيّرش سعر أي خطة. */
export async function setProviderFallbackAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const key = String(formData.get("provider") ?? "");
  const cents = Math.round(Number(formData.get("fallback") ?? 0)) * 100;
  if (!["whatsapp", "sms", "hosting"].includes(key) || cents <= 0) {
    redirect("/app/admin/subscriptions?error=" + encodeURIComponent("اكتب سعر بديل أكبر من صفر"));
  }
  const { setProviderFallback } = await import("@/lib/provider-price");
  setProviderFallback(key as any, cents, user.id);
  audit(user.id, "provider_price.fallback", "app_settings", key, { cents });
  revalidatePath("/app/admin/subscriptions");
  redirect("/app/admin/subscriptions?saved=1");
}

/** زيادة رصيد رسايل مدرس يدويًا، الرصيد بيتقرأ ويتصرف من message_credits. */
export async function grantMessageCreditsAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const teacherUserId = String(formData.get("teacherUserId") ?? "");
  const units = Math.round(Number(formData.get("units") ?? 0));
  const days = Math.round(Number(formData.get("days") ?? 0)) || 90;
  if (!teacherUserId || units <= 0) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("حدد المدرس وعدد الرسايل."));
  grantCredits({ teacherUserId, channel: "whatsapp", units, validityDays: days, note: "منحة يدوية من الإدارة" });
  audit(user.id, "credits.grant", "user", teacherUserId, { units, days, channel: "whatsapp" });
  notify(teacherUserId, "approval", "رصيد رسايل واتساب", `الإدارة زوّدت رصيدك ${countN(units, "message")}، صالح ${countN(days, "day")}.`, "/app/teacher/storage");
  revalidatePath("/app/admin/subscriptions");
  redirect("/app/admin/subscriptions?saved=1");
}

/** ترتيب الخطط: خطوة لفوق أو لتحت جوه مجموعتها. */
export async function movePlanAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const planId = String(formData.get("planId") ?? "");
  const dir = String(formData.get("dir") ?? "") === "up" ? "up" : "down";
  const ok = movePlan(planId, dir);
  if (!ok) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("الخطة دي في أول القايمة أو آخرها، مفيش مكان تتحرك له"));
  audit(user.id, "plan.reorder", "plan", planId, { dir });
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher/plan");
  redirect("/app/admin/subscriptions?saved=1");
}

/** إرجاع خطة موقوفة للعمل. */
export async function activatePlanAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const planId = String(formData.get("planId") ?? "");
  const plan = getPlan(planId);
  if (!plan) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("الخطة مش موجودة"));
  run(`UPDATE plans SET is_active = 1 WHERE id = ?`, planId);
  audit(user.id, "plan.activate", "plan", planId, {});
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher/plan");
  redirect("/app/admin/subscriptions?saved=1");
}

/** تعديل خطة من شاشتها: الاسم والسعر والحدود والميزات والإيقاف. */
export async function savePlanEditAction(formData: FormData) {
  const user = await requireAdminArea("/app/admin/subscriptions", ["admin"]);
  const planId = String(formData.get("planId") ?? "");
  const plan = getPlan(planId) as any;
  if (!plan) redirect("/app/admin/subscriptions?error=" + encodeURIComponent("الخطة مش موجودة"));
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(`/app/admin/subscriptions/plans/${planId}?error=` + encodeURIComponent("اسم الخطة مطلوب"));
  const num = (k: string) => Math.round(Number(formData.get(k) ?? 0));
  const orNull = (k: string) => (String(formData.get(k) ?? "").trim() === "" ? null : Math.max(0, Number(formData.get(k))));
  const isTeacher = String(plan.plan_kind) === "teacher";
  const active = formData.get("active") ? 1 : 0;
  // الخطة المجانية هي اللي أي مدرس من غير اشتراك بيقع عليها، فمينفعش تتوقف.
  if (!isTeacher || Number(plan.price_cents) === 0) {
    if (!active && Number(plan.price_cents) === 0) redirect(`/app/admin/subscriptions/plans/${planId}?error=` + encodeURIComponent("الخطة المجانية مش بتتقفل، أي مدرس من غير اشتراك بيرجع لها"));
  }
  if (isTeacher) {
    const price = Math.round(Number(formData.get("price") ?? 0)) * 100;
    run(`UPDATE plans SET name_ar = ?, price_cents = ?, duration_days = ?, course_limit = ?, student_limit = ?, is_active = ?, icon_key = ?, color_key = ?, updated_at = ? WHERE id = ?`,
      name, price, orNull("days"), orNull("courseLimit"), orNull("studentLimit"), active,
      String(formData.get("iconKey") ?? "") || null, String(formData.get("colorKey") ?? "") || null, nowIso(), planId);
    savePlanFeatures(planId, formData.getAll("features").map(String));
    audit(user.id, "plan.update", "plan", planId, { name, price, active });
  } else {
    const cost = num("cost") * 100, margin = num("margin") * 100;
    const unitCost = num("unitCost") * 100, unitMargin = num("unitMargin") * 100;
    const units = num("units");
    // نفس معادلة الإضافة: سعر البيع = تكلفة + هامش + (وحدات × (تكلفة الوحدة + هامشها)).
    const price = cost + margin + units * (unitCost + unitMargin);
    run(`UPDATE plans SET name_ar = ?, price_cents = ?, cost_cents = ?, margin_cents = ?, months = ?, storage_gb = ?, whatsapp_messages = ?, domain_included = ?, name_included = ?, feature_key = ?, icon_key = ?, color_key = ?, unit_cost_cents = ?, unit_margin_cents = ?, units_included = ?, validity_days = ?, is_active = ?, updated_at = ? WHERE id = ?`,
      name, price, cost, margin, num("months"), num("gb"), num("messages"), formData.get("domain") ? 1 : 0, formData.get("nameinc") ? 1 : 0,
      String(formData.get("featureKey") ?? "") || null, String(formData.get("iconKey") ?? "") || null, String(formData.get("colorKey") ?? "") || null,
      unitCost, unitMargin, units, num("validityDays"), active, nowIso(), planId);
    audit(user.id, "plan.update", "plan", planId, { name, price, active });
  }
  revalidatePath("/app/admin/subscriptions");
  revalidatePath("/app/teacher/plan");
  redirect(`/app/admin/subscriptions/plans/${planId}?saved=1`);
}

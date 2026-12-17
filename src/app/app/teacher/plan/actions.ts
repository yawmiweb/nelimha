"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { all, get } from "@/lib/db";
import { openPlanRequest, getPlan } from "@/lib/plans";
import { notify } from "@/lib/system";

/** طلب اشتراك من المدرس: صف في طلبات الأدمن + إشعار لكل إدارة. مفيش أي دفع أونلاين. */
export async function requestPlanAction(formData: FormData) {
  const user = await requireRoles(["teacher"], "/app/teacher/plan");
  const planId = String(formData.get("planId") ?? "").trim();
  const plan = planId ? getPlan(planId) : null;
  if (!plan) redirect(`/app/teacher/plan?error=${encodeURIComponent("الخطة مش موجودة")}`);
  const existing = get<{ id: string }>(`SELECT id FROM plan_requests WHERE teacher_user_id = ? AND status = 'open' LIMIT 1`, user.id);
  if (existing) redirect(`/app/teacher/plan?error=${encodeURIComponent("عندك طلب مفتوح بالفعل، والإدارة بتراجعه.")}`);
  openPlanRequest(user.id, planId);
  const admins = all<{ id: string }>(`SELECT DISTINCT user_id AS id FROM user_roles WHERE role IN ('admin','support')`);
  for (const a of admins) {
    notify(a.id, "plan_request", "طلب اشتراك جديد", `${user.full_name ?? "مدرس"} طلب خطة «${plan.name_ar}».`, "/app/admin/plans");
  }
  revalidatePath("/app/teacher/plan");
  redirect(`/app/teacher/plan?sent=1`);
}

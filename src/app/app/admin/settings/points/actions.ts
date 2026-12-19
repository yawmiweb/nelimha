"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdminArea } from "@/lib/access";
import { audit } from "@/lib/system";
import { savePointsSettings, type PointsDisplay, type PointsPeriod } from "@/lib/points-settings";

const P = "/app/admin/settings/points";

export async function savePointsAction(formData: FormData) {
  const admin = await requireAdminArea(P, ["admin"]);
  const enabled = formData.get("enabled") ? true : false;
  const display = String(formData.get("display") ?? "masked") as PointsDisplay;
  const period = String(formData.get("period") ?? "month") as PointsPeriod;
  const rateRaw = Number(String(formData.get("rate") ?? "1"));
  if (!["full", "masked", "hidden"].includes(display)) redirect(`${P}?error=` + encodeURIComponent("وضع العرض غير معروف"));
  if (!["week", "month", "term"].includes(period)) redirect(`${P}?error=` + encodeURIComponent("مدة الدورة غير معروفة"));
  if (!Number.isFinite(rateRaw) || rateRaw <= 0 || rateRaw > 10) redirect(`${P}?error=` + encodeURIComponent("معامل النقاط لازم يكون بين 0.1 و10"));
  savePointsSettings({ enabled, display, period, rate: Math.round(rateRaw * 100) / 100 });
  audit(admin.id, "settings.points", "app_settings", "points", { enabled, display, period, rate: rateRaw });
  revalidatePath(P);
  revalidatePath("/app/student/points");
  redirect(`${P}?saved=1`);
}

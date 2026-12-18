"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { decideKeywords } from "@/lib/search-visibility";
import { audit, notify } from "@/lib/system";

export async function searchPriorityAction(formData: FormData) {
  const user = await requireRoles(["admin"], "/app/admin/search-priority");
  const teacherId = String(formData.get("teacherId") ?? "");
  const decision = String(formData.get("decision") ?? "active") === "rejected" ? "rejected" : "active";
  const keywords = String(formData.get("keywords") ?? "");
  const note = String(formData.get("note") ?? "");
  const res = decideKeywords(teacherId, decision, user.id, keywords, note);
  if (!res.ok) redirect("/app/admin/search-priority?error=" + encodeURIComponent(res.error));
  audit(user.id, decision === "active" ? "search_priority.approve" : "search_priority.reject", "user", teacherId, { keywords });
  notify(teacherId, "approval",
    decision === "active" ? "أولوية الظهور اتفعّلت" : "طلب أولوية الظهور اترفض",
    decision === "active" ? `كلماتك: ${keywords}` : note || "تواصل مع الدعم للتفاصيل",
    "/app/teacher/storage");
  revalidatePath("/app/admin/search-priority");
  revalidatePath("/courses");
  redirect("/app/admin/search-priority?saved=1");
}

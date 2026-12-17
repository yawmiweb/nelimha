"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRoles } from "@/lib/access";
import { all, get, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";
import { fixCatalog } from "@/lib/catalog-fix";

const P = "/app/admin/oneoff";

/**
 * تعديل بيانات لمرة واحدة — بيتنفذ بضغطة من المالك بس.
 * مفيش أي كتابة وقت فتح الصفحة، ولا في مسار الإقلاع، ولا مع أول طلب.
 */
export async function resetUnlockGatesAction() {
  const user = await requireRoles(["admin"], P);

  const total = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes`)?.c ?? 0);
  const rows = all<any>(`SELECT id, lecture_id, title, type, unlocks_next FROM lecture_nodes WHERE unlocks_next = 1 ORDER BY lecture_id, position`);
  const assess = rows.filter((r) => r.type === "homework" || r.type === "exam").length;
  const media = rows.length - assess;

  // النسخة الاحتياطية الأول — لو فشلت، مفيش تعديل خالص.
  const stamp = nowIso().replace(/[:.]/g, "-");
  const key = `backup_unlock_gates_${stamp}`;
  run(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`,
    key, JSON.stringify({ taken_at: nowIso(), total, gating: rows.length, rows }));

  const changed = rows.length;
  if (changed > 0) run(`UPDATE lecture_nodes SET unlocks_next = 0 WHERE unlocks_next = 1`);

  audit(user.id, "oneoff.unlock_gates_reset", "system", key, { total, changed, assess, media });
  revalidatePath("/app/teacher");
  redirect(`${P}?done=1&changed=${changed}&total=${total}&gates=${rows.length}&assess=${assess}&media=${media}`);
}

/**
 * إصلاح كتالوج المواد وتخصصات المدرس — بيضيف الناقص، بيدمج المكرر، وبيشيل
 * المادة التجريبية. آمن لو اتكرر، وبيحفظ نسخة قبل أي حذف.
 */
export async function fixCatalogAction() {
  const user = await requireRoles(["admin"], P);
  const report = fixCatalog();
  audit(user.id, "oneoff.catalog_fix", "system", report.backupKey ?? "catalog", report);
  revalidatePath("/app/admin/catalog");
  revalidatePath("/app/teacher/courses");
  const q = new URLSearchParams({
    catalog: "1",
    added: String(report.subjectsAdded),
    merged: String(report.subjectsMerged),
    removed: String(report.subjectsRemoved),
    specs: String(report.specialtiesMerged),
  });
  redirect(`${P}?${q.toString()}`);
}

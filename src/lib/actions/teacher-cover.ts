"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacherArea } from "@/lib/access";
import { run } from "@/lib/db";
import { saveUpload } from "@/lib/media";
import { ensureCoverColumn } from "@/lib/teacher-cover";

const MAX_COVER = 6 * 1024 * 1024;

/** غلاف صفحة المدرس من جهاز المدرس نفسه: عرضه 3 أضعاف ارتفاعه تقريبًا. */
export async function uploadTeacherCoverAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/profile", ["teacher"]);
  ensureCoverColumn();
  const back = "/app/teacher/profile";
  const fail = (msg: string) => redirect(`${back}?error=${encodeURIComponent(msg)}`);
  const file = formData.get("cover");
  if (!(file instanceof File) || file.size === 0) fail("اختار صورة الغلاف الأول.");
  const f = file as File;
  if (f.size > MAX_COVER) fail("الصورة كبيرة، 6 ميجا كحد أقصى.");
  if (f.type && !/^image\/(png|jpe?g|webp)$/i.test(f.type)) fail("الغلاف يكون PNG أو JPG أو WebP.");
  let assetId: string | null = null;
  try {
    const asset = await saveUpload(f, { ownerId: user.id, policy: "public", originalName: f.name });
    assetId = asset?.id ?? null;
  } catch (err) {
    fail(String((err as Error)?.message ?? "مش قادرين نرفع الصورة، جرّب تاني."));
  }
  if (!assetId) fail("مش قادرين نرفع الصورة، جرّب تاني.");
  run(`UPDATE teacher_profiles SET cover_asset_id = ? WHERE user_id = ?`, assetId, user.id);
  revalidatePath(back);
  revalidatePath(`/teachers/${user.id}`);
  redirect(`${back}?saved=1`);
}

export async function removeTeacherCoverAction(formData: FormData) {
  const user = await requireTeacherArea("/app/teacher/profile", ["teacher"]);
  ensureCoverColumn();
  const back = String(formData.get("back") ?? "/app/teacher/profile");
  run(`UPDATE teacher_profiles SET cover_asset_id = NULL WHERE user_id = ?`, user.id);
  revalidatePath(back);
  revalidatePath(`/teachers/${user.id}`);
  redirect(`${back}?saved=1`);
}

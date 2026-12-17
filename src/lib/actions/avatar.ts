"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/access";
import { run } from "@/lib/db";
import { saveUpload } from "@/lib/media";

const MAX_AVATAR = 4 * 1024 * 1024;

/** صورة البروفايل: مربّعة تقريبًا، حد 4 ميجا، والملف نفسه هو اللي بيتحقق منه. */
export async function uploadAvatarAction(formData: FormData) {
  const user = await requireUser("/app");
  const back = String(formData.get("back") ?? "/app");
  const file = formData.get("avatar");
  const fail = (msg: string) => redirect(`${back}?error=${encodeURIComponent(msg)}`);

  if (!(file instanceof File) || file.size === 0) fail("اختار صورة الأول.");
  const f = file as File;
  if (f.size > MAX_AVATAR) fail("الصورة كبيرة — 4 ميجا كحد أقصى.");
  if (f.type && !/^image\/(png|jpe?g|webp)$/i.test(f.type)) fail("الصورة تكون PNG أو JPG أو WebP.");

  let assetId: string | null = null;
  try {
    const asset = await saveUpload(f, { ownerId: user.id, policy: "public", originalName: f.name });
    assetId = asset?.id ?? null;
  } catch (err) {
    fail(String((err as Error)?.message ?? "مش قادرين نرفع الصورة، جرّب تاني."));
  }
  if (!assetId) fail("مش قادرين نرفع الصورة، جرّب تاني.");

  run(`UPDATE users SET avatar_asset_id = ? WHERE id = ?`, assetId, user.id);
  revalidatePath(back);
  revalidatePath("/app");
  redirect(`${back}?saved=1`);
}

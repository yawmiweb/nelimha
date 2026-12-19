"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AppError, requireTeacherArea } from "@/lib/access";
import { get, id, nowIso, run } from "@/lib/db";
import { audit } from "@/lib/system";
import { teacherPlan } from "@/lib/plans";
import { trySaveUpload } from "@/lib/media";

const BACK = "/app/teacher/story";
const back = (msg?: string, ok?: string) =>
  redirect(msg ? `${BACK}?error=${encodeURIComponent(msg)}` : `${BACK}?saved=${encodeURIComponent(ok ?? "1")}`);

/** حد الستوري اليومي من الباقة — الرقم من الداتابيز، مش من الكود. */
function dailyLimit(teacherId: string): number {
  const { plan } = teacherPlan(teacherId);
  return Number((plan as any)?.story_per_day ?? 0);
}

function todayCount(teacherId: string): number {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return get<{ c: number }>(
    `SELECT COUNT(*) c FROM teacher_stories WHERE teacher_user_id = ? AND created_at >= ?`, teacherId, start.toISOString()
  )?.c ?? 0;
}

/** نشر ستوري: نص وصورة اختيارية، وبيفضل ظاهر 24 ساعة. */
export async function publishStoryAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 3) back("اكتب نص الستوري — 3 حروف على الأقل.");
  if (body.length > 300) back("نص الستوري طويل — 300 حرف كحد أقصى.");
  const limit = dailyLimit(user.id);
  if (limit <= 0) back("الستوري مش متاح في خطتك الحالية. شوف صفحة الخطط.");
  if (todayCount(user.id) >= limit) back(`وصلت لحد الستوري اليومي في خطتك (${limit}). جرّب بكرة.`);
  const file = formData.get("image");
  let assetId: string | null = null;
  if (file instanceof File && file.size > 0) {
    const { asset, error } = await trySaveUpload(file, { ownerId: user.id, policy: "course", courseId: null, originalName: file.name });
    if (error) back(error);
    assetId = asset?.id ?? null;
  }
  const storyId = id("sty");
  const expires = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  run(`INSERT INTO teacher_stories (id, teacher_user_id, body, asset_id, audience, created_by, created_at, expires_at)
       VALUES (?,?,?,?, 'students', ?, ?, ?)`,
    storyId, user.id, body, assetId, user.actorId, nowIso(), expires);
  audit(user.actorId, "story.publish", "teacher_story", storyId, { hasImage: Boolean(assetId) });
  revalidatePath(BACK);
  back(undefined, "published");
}

/** حذف ستوري — بيختفي فورًا من عند الطلاب. */
export async function deleteStoryAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const storyId = String(formData.get("storyId") ?? "");
  const row = get<any>(`SELECT * FROM teacher_stories WHERE id = ? AND teacher_user_id = ?`, storyId, user.id);
  if (!row) throw new AppError("الستوري مش موجود", 404);
  run(`DELETE FROM teacher_stories WHERE id = ?`, storyId);
  audit(user.actorId, "story.delete", "teacher_story", storyId, {});
  revalidatePath(BACK);
  back(undefined, "deleted");
}

"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import { requestTopup, buyCourseWithWallet } from "@/lib/wallet";

export async function topupRequestAction(formData: FormData) {
  const user = await requireUser("/app/student/wallet");
  const amount = Math.round(Number(String(formData.get("amount") ?? "0")) * 100);
  const methodId = String(formData.get("methodId") ?? "");
  const reference = String(formData.get("reference") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  // الصورة بتتحفظ الأول، ولو مفيش صورة الطلب مايتسجلش أصلًا.
  const { saveUpload } = await import("@/lib/media");
  const asset = await saveUpload(formData.get("proof") as File | null, { ownerId: user.id, policy: "private" });
  if (!asset) redirect(`/app/student/wallet?error=${encodeURIComponent("ارفع صورة التحويل الأول.")}`);
  const res = requestTopup(user.id, amount, methodId, reference, note, asset!.id);
  revalidatePath("/app/student/wallet");
  if (!res.ok) redirect(`/app/student/wallet?error=${encodeURIComponent(res.error)}`);
  redirect("/app/student/wallet?ok=1");
}

export async function buyWithWalletAction(formData: FormData) {
  const user = await requireUser("/app/student/wallet");
  const courseId = String(formData.get("courseId") ?? "");
  const res = buyCourseWithWallet(user.id, courseId);
  revalidatePath("/app/student/wallet");
  if (!res.ok) redirect(`/app/student/wallet?error=${encodeURIComponent(res.error)}`);
  redirect(`/app/student/courses/${courseId}`);
}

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
  const res = requestTopup(user.id, amount, methodId, reference, note);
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

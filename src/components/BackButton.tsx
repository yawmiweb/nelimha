"use client";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";

/**
 * قاعدة التنقل: الصفحة الرئيسية فيها «حسابي»، وأي صفحة أعمق فيها «رجوع» بيرجع
 * للمستوى اللي قبله، ولو الصفحة اتفتحت من لينك مباشر (مفيش تاريخ) بيرجع للرئيسية.
 */
export function BackButton({ fallback, className = "btn btn-outline btn-sm", label = "رجوع" }: { fallback: string; className?: string; label?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
    >
      <ArrowRight size={15} /> {label}
    </button>
  );
}

/**
 * نسخة الهيدر العام: «رجوع» في أي صفحة أعمق، ومفيش «حسابي» خالص في أي صفحة.
 * المستوى الأول للزائر لسه فيه دخول/إنشاء حساب لأنه مش داخل أصلًا.
 */
export function PublicHeaderAction({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const depth = (pathname ?? "/").split("/").filter(Boolean).length;
  if (depth >= 2) return <BackButton fallback="/courses" />;
  if (signedIn) return null;
  return (
    <>
      <Link href="/login" className="btn btn-ghost btn-sm">دخول</Link>
      <Link href="/signup" className="btn btn-primary btn-sm">إنشاء حساب</Link>
    </>
  );
}

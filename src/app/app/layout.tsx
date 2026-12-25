export const dynamic = "force-dynamic";
import { requireUser } from "@/lib/access";
import { reviewState } from "@/lib/review";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { dueAnnouncements } from "@/lib/announcements";
import { all } from "@/lib/db";
import { Suspense } from "react";
import AppLoading from "./loading";
import { ResultFlash } from "@/components/ResultFlash";


export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/app");
  const roles = user.roles.map((r) => r.role as string);
  // بوابة /app كلها: حساب من غير أي دور مايدخلش أي مسار تحت /app.
  if (roles.length === 0) redirect("/no-access");
  // حالة الطلب بتتفرض في كل طلب محمي، مش عند الدخول بس:
  // الحساب اللي لسه في المراجعة أو اترفض مش بيدخل أي لوحة.
  if (!roles.includes("admin") && !roles.includes("support")) {
    const state = reviewState(user.id);
    if (state.status === "rejected") redirect("/review/rejected");
    // المدرس اللي لسه تحت المراجعة بيدخل يجهّز مسودات؛ النشر واستقبال الطلاب
    // مقفولين على السيرفر في review.ts. باقي الأدوار بتستنى بره لحد الاعتماد.
    const canDraft = roles.some((r) => r === "teacher" || r === "academy" || r === "teacher_team");
    if (!canDraft && (state.status === "pending" || state.status === "needs_info")) redirect("/review/pending");
  }
  const enrolled = all<any>(
    `SELECT course_id FROM enrollments WHERE student_user_id = ? AND status = 'active'`, user.id
  ).map((r) => r.course_id as string);
  const banners = dueAnnouncements(user.id, roles, enrolled, "in").map((a) => ({
    id: a.id, title: a.title, body: a.body, style_key: a.style_key, owner_kind: a.owner_kind,
  }));
  return (
    <AppShell user={user} banner={banners.length ? <AnnouncementBanner items={banners} /> : null}>
      {/* هيكل التحميل بيغطي أول تحميل للصفحة كمان، مش التنقل بس: الشل مابيظهرش فاضي أبدًا. */}
      <ResultFlash />
      <Suspense fallback={<AppLoading />}>{children}</Suspense>
    </AppShell>
  );
}

import { NextResponse, type NextRequest } from "next/server";

/**
 * بيحط مسار الصفحة الحالية في هيدر الطلب، عشان حارس المنطقة (layout) يعرف
 * الصفحة اللي بتتفتح ويقفلها بـ404 لو مش من تخصص العضو.
 * الحارس نفسه بيقرا الداتابيز، فالتحقق هنا مافيش فيه أي قاعدة بيانات.
 */
/**
 * مسارات أب لصفحات تفاصيل بس: مفيش ليها صفحة مستقلة، فلما حد يفتحها باللينك
 * المباشر بتطلع 404. بنوديه منها لأقرب صفحة حقيقية بدل ما يقع على صفحة مش موجودة.
 */
const BARE_PATHS: Record<string, string> = {
  "/app/student/assessments": "/app/student/tasks",
  "/app/student/attempts": "/app/student/results",
  "/app/student/files": "/app/student/courses",
  "/app/student/items": "/app/student/courses",
  "/app/student/story": "/app/student",
  "/app/student/subscribe": "/courses",
  "/app/teacher/books/orders": "/app/teacher/books",
  "/app/teacher/preview": "/app/teacher/preview/profile",
  "/app/admin/subscriptions/plans": "/app/admin/subscriptions",
};

export function middleware(req: NextRequest) {
  const target = BARE_PATHS[req.nextUrl.pathname.replace(/\/$/, "")];
  if (target) return NextResponse.redirect(new URL(target, req.url), 307);
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/app/:path*"] };

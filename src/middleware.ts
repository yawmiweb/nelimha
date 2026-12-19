import { NextResponse, type NextRequest } from "next/server";

/**
 * بيحط مسار الصفحة الحالية في هيدر الطلب، عشان حارس المنطقة (layout) يعرف
 * الصفحة اللي بتتفتح ويقفلها بـ404 لو مش من تخصص العضو.
 * الحارس نفسه بيقرا الداتابيز، فالتحقق هنا مافيش فيه أي قاعدة بيانات.
 */
export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/app/:path*"] };

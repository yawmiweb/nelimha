import { SessionUser } from "@/lib/auth";
import { get } from "@/lib/db";
import { planAllows } from "@/lib/plans";
import { AppFrame, NavGroup } from "./AppFrame";

const ROLE_LABELS: Record<string, string> = {
  student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس",
  admin: "إدارة نِلِمّها", support: "دعم نِلِمّها",
};

export function buildNav(user: SessionUser): { groups: NavGroup[]; home: string } {
  const role = user.primary_role;
  const unread = get<any>(`SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read_at IS NULL`, user.id)?.c ?? 0;

  if (role === "student") {
    return {
      home: "/app/student",
      groups: [
        { label: "التعلم", items: [
          { href: "/app/student", label: "الرئيسية", icon: "dashboard" },
          { href: "/app/student/courses", label: "كورساتي", icon: "courses" },
          { href: "/app/student/wallet", label: "المحفظة", icon: "payments" },
          { href: "/app/student/payments", label: "الدفع", icon: "wallet" },
          { href: "/courses", label: "اكتشف كورسات", icon: "discover" },
        ]},
        { label: "المتابعة", items: [
          { href: "/app/student/tasks", label: "مركز المهام", icon: "clipboard" },
          { href: "/app/student/calendar", label: "التقويم", icon: "clipboard" },
          { href: "/app/student/favorites", label: "المفضلة", icon: "courses" },
          { href: "/app/student/search", label: "البحث في كورساتي", icon: "dashboard" },
          { href: "/app/student/results", label: "نتائجي", icon: "results" },
          { href: "/app/student/mistakes", label: "دفتر الأخطاء", icon: "mistakes" },
          { href: "/app/student/points", label: "النقاط والأوائل", icon: "points" },
          { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
        ]},
        { label: "المساعدة", items: [
          { href: "/app/support", label: "الدعم", icon: "support" },
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
  }
  if (role === "parent") {
    return {
      home: "/app/parent",
      groups: [
        { label: "المتابعة", items: [
          { href: "/app/parent", label: "الأبناء", icon: "parent" },
          { href: "/app/parent/link", label: "ربط طالب", icon: "users" },
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
          { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
        ]},
        { label: "المساعدة", items: [
          { href: "/app/support", label: "الدعم", icon: "support" },
        ]},
      ],
    };
  }
  if (role === "teacher") {
    const orders = get<any>(
      `SELECT COUNT(*) c FROM subscription_orders o JOIN courses c2 ON c2.id = o.course_id
       WHERE c2.teacher_user_id = ? AND o.status IN ('proof_uploaded','under_review')`, user.id
    )?.c ?? 0;
    const tickets = get<any>(
      `SELECT COUNT(*) c FROM support_tickets WHERE scope = 'teacher' AND scope_id = ? AND status IN ('new','in_review')`, user.id
    )?.c ?? 0;
    return {
      home: "/app/teacher",
      groups: [
        { label: "الكورسات", items: [
          { href: "/app/teacher", label: "لوحة التحكم", icon: "dashboard" },
          { href: "/app/teacher/courses", label: "كورساتي", icon: "courses" },
          { href: "/app/teacher/students", label: "الطلاب", icon: "students" },
          { href: "/app/teacher/stats", label: "الإحصائيات", icon: "stats" },
        ]},
        { label: "التشغيل", items: [
          { href: "/app/teacher/orders", label: "طلبات الاشتراك", icon: "orders", count: orders },
          { href: "/app/teacher/storage", label: "مساحة التخزين", icon: "wallet" },
          { href: "/app/teacher/finance", label: "أرباحي", icon: "payments" },
          { href: "/app/teacher/payments", label: "طرق الدفع", icon: "payments" },
          { href: "/app/teacher/announcements", label: "الإعلانات", icon: "notifications" },
          { href: "/app/teacher/wallet", label: "فلوسي", icon: "payments" },
          { href: "/app/teacher/whatsapp", label: "واتساب", icon: "tickets" },
          ...(planAllows(user.id, "wa_campaigns") ? [{ href: "/app/teacher/whatsapp/send", label: "حملة إرسال", icon: "tickets" }] : []),
          { href: "/app/teacher/team", label: "الفريق والصلاحيات", icon: "team" },
          { href: "/app/teacher/support", label: "دعم المدرس", icon: "support", count: tickets },
          { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
        ]},
        { label: "الحساب", items: [
          { href: "/app/teacher/profile", label: "صفحتي العامة", icon: "user" },
          { href: "/app/teacher/preview/profile", label: "معاينة صفحتي", icon: "eye" },
          { href: "/app/teacher/plan", label: "خطتي", icon: "payments" },
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
  }
  const queue = get<any>(`SELECT COUNT(*) c FROM verification_requests WHERE status = 'pending'`)?.c ?? 0;
  const tickets = get<any>(`SELECT COUNT(*) c FROM support_tickets WHERE scope = 'platform' AND status IN ('new','in_review')`)?.c ?? 0;
  const planReqs = get<any>(`SELECT COUNT(*) c FROM plan_requests WHERE status = 'open'`)?.c ?? 0;
  // فلوس مستنية = طلبات شحن محفظة + طلبات اشتراك وصل إثباتها. البادچ بيختفي لما يبقى صفر.
  const topupsPending = get<any>(`SELECT COUNT(*) c FROM wallet_topups WHERE status = 'pending'`)?.c ?? 0;
  const ordersPending = get<any>(`SELECT COUNT(*) c FROM subscription_orders WHERE status IN ('proof_uploaded','under_review')`)?.c ?? 0;
  const moneyPending = Number(topupsPending) + Number(ordersPending);
  return {
    home: "/app/admin",
    groups: [
      { label: "الإدارة", items: [
        { href: "/app/admin", label: "لوحة التحكم", icon: "dashboard" },
        { href: "/app/admin/stats", label: "الإحصائيات", icon: "stats" },
        { href: "/app/admin/queue", label: "قائمة الانتظار", icon: "queue", count: queue },
        { href: "/app/admin/users", label: "المستخدمون", icon: "users" },
        { href: "/app/admin/password-resets", label: "استعادة كلمة المرور", icon: "key" },
        { href: "/app/admin/catalog", label: "الكتالوج التعليمي", icon: "catalog" },
        { href: "/app/admin/courses", label: "الكورسات", icon: "courses" },
        { href: "/app/admin/tickets", label: "الدعم المركزي", icon: "tickets", count: tickets },
        { href: "/app/admin/announcements", label: "الإعلانات", icon: "notifications" },
        { href: "/app/admin/wallet", label: "الفلوس", icon: "payments" },
        { href: "/app/admin/plans", label: "خطط المدرسين", icon: "catalog", count: planReqs },
        { href: "/app/admin/subscriptions", label: "اشتراكات التخزين", icon: "wallet" },
        { href: "/app/admin/usage", label: "إحصائيات الاستهلاك", icon: "stats" },
        { href: "/app/admin/dues", label: "مستحقات المنصة", icon: "wallet" },
        { href: "/app/admin/finance", label: "أرباح المنصة", icon: "payments" },
        { href: "/app/admin/search-priority", label: "أولوية الظهور في البحث", icon: "search" },
          { href: "/app/admin/whatsapp", label: "واتساب المنصة", icon: "tickets" },
          { href: "/app/admin/whatsapp/send", label: "حملة إرسال", icon: "tickets" },
        { href: "/app/admin/events", label: "مناسبات الإدارة", icon: "clipboard" },
          { href: "/app/admin/audit", label: "سجل التدقيق", icon: "audit" },
        { href: "/app/admin/settings/points", label: "إعدادات النقاط", icon: "points" },
        { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
      ]},
      { label: "المالية", items: [
        { href: "/app/admin/money", label: "فلوس مستنية", icon: "payments", count: moneyPending },
      ]},
    ],
  };
}

export function AppShell({ user, children, banner }: { user: SessionUser; children: React.ReactNode; banner?: React.ReactNode }) {
  const { groups, home } = buildNav(user);
  const unread = get<any>(`SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read_at IS NULL`, user.id)?.c ?? 0;
  const role = user.primary_role;
  const points = get<any>(`SELECT COALESCE(SUM(points),0) p FROM points_ledger WHERE user_id = ?`, user.id)?.p ?? 0;
  // زر المحفظة في الشريط العلوي مربوط بالدور من الأول: كل دور بيفتح محفظته هو،
  // والفريلانسر جاهز من دلوقتي عشان يشتغل أول ما دوره يتبني.
  const walletByRole: Record<string, string> = {
    student: "/app/student/wallet",
    teacher: "/app/teacher/wallet",
    teacher_team: "/app/teacher/wallet",
    admin: "/app/admin/wallet",
    support: "/app/admin/wallet",
    freelancer: "/app",
  };
  const studentWallet = walletByRole[role]
    ? { points, walletHref: walletByRole[role], walletLabel: "المحفظة" }
    : {};
  // الشريط العلوي كان بيعرض «المهمة الأولى» من أول عنصر في المنصة كلها — كلام مش صحيح
  // لكل طالب. اتشال لحد ما يبقى ليه مصدر حقيقي (آخر عنصر ناقص للطالب نفسه).
  const ticker = undefined;
  return (
    <AppFrame
      groups={groups}
      homeHref={home}
      banner={banner}
      ticker={ticker}
      user={{
        name: user.full_name,
        phone: user.phone ?? undefined,
        avatarUrl: (user as any).avatar_asset_id ? `/api/files/${(user as any).avatar_asset_id}` : undefined,
        role,
        roleLabel: ROLE_LABELS[role] ?? "مستخدم",
        unread,
        notificationsHref: "/app/notifications",
        ...studentWallet,
      }}
    >
      {children}
    </AppFrame>
  );
}

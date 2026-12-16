import { SessionUser } from "@/lib/auth";
import { get } from "@/lib/db";
import { AppFrame, NavGroup } from "./AppFrame";

const ROLE_LABELS: Record<string, string> = {
  student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس",
  academy: "أكاديمية", admin: "إدارة نِلِمّها", support: "دعم نِلِمّها",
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
          { href: "/courses", label: "اكتشف كورسات", icon: "discover" },
        ]},
        { label: "المتابعة", items: [
          { href: "/app/student/tasks", label: "مركز المهام", icon: "clipboard" },
          { href: "/app/student/results", label: "نتائجي", icon: "results" },
          { href: "/app/student/mistakes", label: "دفتر الأخطاء", icon: "mistakes" },
          { href: "/app/student/points", label: "النقاط والأوائل", icon: "points" },
          { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
        ]},
        { label: "المساعدة", items: [
          { href: "/app/support", label: "الدعم", icon: "support" },
          { href: "/app/student/settings", label: "الإعدادات", icon: "settings" },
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
          { href: "/app/teacher/payments", label: "طرق الدفع", icon: "payments" },
          { href: "/app/teacher/announcements", label: "الإعلانات", icon: "notifications" },
          { href: "/app/teacher/wallet", label: "فلوسي", icon: "payments" },
          { href: "/app/teacher/whatsapp", label: "واتساب", icon: "tickets" },
          { href: "/app/teacher/whatsapp/send", label: "حملة إرسال", icon: "tickets" },
          { href: "/app/teacher/team", label: "الفريق والصلاحيات", icon: "team" },
          { href: "/app/teacher/support", label: "دعم المدرس", icon: "support", count: tickets },
          { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
        ]},
        { label: "الحساب", items: [
          { href: "/app/teacher/profile", label: "صفحتي العامة", icon: "user" },
          { href: "/app/teacher/preview/profile", label: "معاينة صفحتي", icon: "eye" },
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
  }
  if (role === "academy") {
    return {
      home: "/app/academy",
      groups: [
        { label: "الأكاديمية", items: [
          { href: "/app/academy", label: "لوحة التحكم", icon: "dashboard" },
          { href: "/app/academy/branches", label: "الفروع", icon: "branches" },
          { href: "/app/academy/courses", label: "الكورسات", icon: "courses" },
          { href: "/app/academy/orders", label: "الاشتراكات", icon: "receipts" },
          { href: "/app/academy/stats", label: "الإحصائيات", icon: "stats" },
          { href: "/app/academy/announcements", label: "الإعلانات", icon: "notifications" },
          { href: "/app/academy/whatsapp", label: "واتساب", icon: "tickets" },
          { href: "/app/academy/whatsapp/send", label: "حملة إرسال", icon: "tickets" },
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
          { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
        ]},
      ],
    };
  }
  const queue = get<any>(`SELECT COUNT(*) c FROM verification_requests WHERE status = 'pending'`)?.c ?? 0;
  const tickets = get<any>(`SELECT COUNT(*) c FROM support_tickets WHERE scope = 'platform' AND status IN ('new','in_review')`)?.c ?? 0;
  return {
    home: "/app/admin",
    groups: [
      { label: "الإدارة", items: [
        { href: "/app/admin", label: "لوحة التحكم", icon: "dashboard" },
        { href: "/app/admin/stats", label: "الإحصائيات", icon: "stats" },
        { href: "/app/admin/queue", label: "قائمة الانتظار", icon: "queue", count: queue },
        { href: "/app/admin/users", label: "المستخدمون", icon: "users" },
        { href: "/app/admin/catalog", label: "الكتالوج التعليمي", icon: "catalog" },
        { href: "/app/admin/courses", label: "الكورسات", icon: "courses" },
        { href: "/app/admin/tickets", label: "الدعم المركزي", icon: "tickets", count: tickets },
        { href: "/app/admin/announcements", label: "الإعلانات", icon: "notifications" },
        { href: "/app/admin/wallet", label: "الفلوس", icon: "payments" },
          { href: "/app/admin/whatsapp", label: "واتساب المنصة", icon: "tickets" },
          { href: "/app/admin/whatsapp/send", label: "حملة إرسال", icon: "tickets" },
        { href: "/app/admin/audit", label: "سجل التدقيق", icon: "audit" },
        { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        { href: "/app/notifications", label: "الإشعارات", icon: "notifications", count: unread },
      ]},
    ],
  };
}

export function AppShell({ user, children, banner }: { user: SessionUser; children: React.ReactNode; banner?: React.ReactNode }) {
  const { groups, home } = buildNav(user);
  const unread = get<any>(`SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read_at IS NULL`, user.id)?.c ?? 0;
  const role = user.primary_role;
  const points = get<any>(`SELECT COALESCE(SUM(points),0) p FROM points_ledger WHERE user_id = ?`, user.id)?.p ?? 0;
  const studentWallet = role === "student" ? { points, walletHref: "/app/student/points", walletLabel: "نقاطي" } : {};
  const nextItem = role === "student"
    ? get<any>(`SELECT ci.title FROM content_items ci ORDER BY ci.position LIMIT 1`)
    : null;
  const ticker = role === "student"
    ? (nextItem ? `المهمة الأولى في برنامجك: ${nextItem.title}` : "برنامجك جاهز — ابدأ بأول محاضرة")
    : undefined;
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

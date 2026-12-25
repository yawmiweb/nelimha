import { SessionUser } from "@/lib/auth";
import { get } from "@/lib/db";
import { planAllows } from "@/lib/plans";
import { AppFrame, NavGroup } from "./AppFrame";
import { adminAllowedPaths, adminHomeFor, teacherAllowedPaths, teacherHomeFor } from "@/lib/team";
import { DEFAULT_PALETTE, DEFAULT_TEMPLATE, PALETTE_COOKIE, TEMPLATE_COOKIE, normalizePalette, normalizeTemplate } from "@/lib/appearance";
import { themesAllowed } from "@/lib/themes-gate";
import { AppearanceReset } from "./AppearanceReset";
import { cookies } from "next/headers";
import { pathAllowed } from "@/lib/specialties";

/** بيصفّي القايمة على المسارات المسموحة لعضو الفريق، الباقي مش موجود أصلًا. */
function visibleGroups(groups: NavGroup[], allowed: string[] | null): NavGroup[] {
  if (!allowed) return groups;
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => pathAllowed(i.href, allowed)) }))
    .filter((g) => g.items.length > 0);
}

const ROLE_LABELS: Record<string, string> = {
  student: "طالب", parent: "ولي أمر", teacher: "مدرس", teacher_team: "فريق مدرس",
  admin: "إدارة نِلِمّها", support: "دعم نِلِمّها", freelancer: "فريلانسر",
};

export function buildNav(user: SessionUser): { groups: NavGroup[]; home: string } {
  const role = user.primary_role;

  // قاعدة القوايم: كل دور عنده مجموعة «كل يوم» مفتوحة فيها اللي بيتعمل كل يوم،
  // والباقي مجموعات مطوية بتتفتح لما تتحتاج. مفيش بندين لنفس الشغل،
  // والإشعارات في الشريط العلوي فمش متكررة في القايمة.
  if (role === "student") {
    return {
      home: "/app/student",
      groups: [
        { label: "كل يوم", defaultOpen: true, items: [
          { href: "/app/student", label: "الرئيسية", icon: "dashboard", bottom: true },
          { href: "/app/student/courses", label: "كورساتي", icon: "courses", bottom: true },
          { href: "/app/student/tasks", label: "مركز المهام", icon: "clipboard", bottom: true },
          { href: "/app/student/results", label: "نتائجي", icon: "results", bottom: true },
          { href: "/app/student/mistakes", label: "دفتر الأخطاء", icon: "mistakes" },
          // الاسم الكامل في القايمة والعنوان، والقصير في شريط الموبايل بس
          { href: "/app/student/search", label: "البحث في كورساتي", shortLabel: "بحث", icon: "search", bottom: true },
        ]},
        { label: "متابعة التقدم", items: [
          { href: "/app/student/calendar", label: "التقويم", icon: "calendar" },
          { href: "/app/student/points", label: "النقاط والأوائل", icon: "points" },
          { href: "/app/student/favorites", label: "المفضلة", icon: "book" },
        ]},
        { label: "المكتبة والفلوس", items: [
          { href: "/app/student/books", label: "الكتب والملازم", icon: "catalog" },
          { href: "/app/student/orders", label: "طلباتي", icon: "orders" },
          { href: "/app/student/wallet", label: "المحفظة", icon: "wallet" },
          { href: "/app/student/payments", label: "الدفع", icon: "payments" },
          { href: "/app/student/activate", label: "تفعيل كود", icon: "key" },
          { href: "/courses", label: "اكتشف كورسات", icon: "discover" },
          { href: "/app/forum", label: "منتدى الكورسات", icon: "chat" },
        ]},
        { label: "الحساب", items: [
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
  }
  if (role === "parent") {
    return {
      home: "/app/parent",
      groups: [
        { label: "كل يوم", defaultOpen: true, items: [
          { href: "/app/parent", label: "الأبناء", icon: "parent" },
          { href: "/app/parent/dues", label: "المستحقات", icon: "wallet" },
          { href: "/app/parent/link", label: "ربط طالب", icon: "userAdd" },
        ]},
        { label: "الحساب", items: [
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
  }
  if (role === "freelancer") {
    return {
      home: "/app/freelancer",
      groups: [
        { label: "كل يوم", defaultOpen: true, items: [
          { href: "/app/freelancer", label: "الطلبات", icon: "inbox" },
          { href: "/app/freelancer/offers", label: "عروضي", icon: "send" },
          { href: "/app/freelancer/deals", label: "اتفاقاتي", icon: "receipts" },
        ]},
        { label: "الحساب", items: [
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
  }
  if (role === "teacher" || role === "teacher_team") {
    const orders = get<any>(
      `SELECT COUNT(*) c FROM subscription_orders o JOIN courses c2 ON c2.id = o.course_id
       WHERE c2.teacher_user_id = ? AND o.status IN ('proof_uploaded','under_review')`, user.id
    )?.c ?? 0;
    const nav = {
      home: "/app/teacher",
      groups: [
        { label: "كل يوم", defaultOpen: true, items: [
          { href: "/app/teacher", label: "لوحة التحكم", icon: "dashboard" },
          { href: "/app/teacher/courses", label: "كورساتي", icon: "courses" },
          { href: "/app/teacher/students", label: "الطلاب", icon: "students" },
          { href: "/app/teacher/orders", label: "طلبات الاشتراك", icon: "orders", count: orders },
          { href: "/app/teacher/messages", label: "الرسايل", icon: "messages" },
        ]},
        { label: "المحتوى", items: [
          { href: "/app/teacher/stats", label: "الإحصائيات", icon: "stats" },
          { href: "/app/teacher/books", label: "الكتب والملازم", icon: "catalog" },
          { href: "/app/teacher/codes", label: "أكواد السنتر", icon: "key" },
          { href: "/app/forum", label: "منتدى الكورسات", icon: "chat" },
        ]},
        { label: "الفلوس", items: [
          { href: "/app/teacher/finance", label: "أرباحي", icon: "money" },
          { href: "/app/teacher/wallet", label: "فلوسي", icon: "wallet" },
          { href: "/app/teacher/payments", label: "طرق الدفع", icon: "payments" },
          { href: "/app/teacher/plan", label: "الخطط", icon: "layers" },
          { href: "/app/teacher/storage", label: "المساحة والرسائل", icon: "folder" },
        ]},
        { label: "التواصل", items: [
          { href: "/app/teacher/announcements", label: "الإعلانات", icon: "announce" },
          { href: "/app/teacher/story", label: "الستوري", icon: "image" },
          { href: "/app/teacher/groups", label: "الجروبات", icon: "users" },
          ...(planAllows(user.id, "wa_campaigns") ? [{ href: "/app/teacher/whatsapp/send", label: "حملة إرسال", icon: "megaphone" }] : []),
        ]},
        { label: "الفريق والحساب", items: [
          { href: "/app/teacher/team", label: "الفريق والصلاحيات", icon: "team" },
          { href: "/app/teacher/freelancers", label: "الفريلانسر", icon: "briefcase" },
          { href: "/app/teacher/profile", label: "صفحتي العامة", icon: "user" },
          { href: "/app/teacher/preview/profile", label: "معاينة صفحتي", icon: "eye" },
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
    return { home: teacherHomeFor(user), groups: visibleGroups(nav.groups, teacherAllowedPaths(user)) };
  }
  const queue = get<any>(`SELECT COUNT(*) c FROM verification_requests WHERE status = 'pending'`)?.c ?? 0;
  const tickets = get<any>(`SELECT COUNT(*) c FROM support_tickets WHERE scope = 'platform' AND status IN ('new','in_review')`)?.c ?? 0;
  // دور الدعم: قايمة على قد اللي حسابه بيفتحه فعلًا.
  if (role === "support") {
    return {
      home: "/app/admin/tickets",
      groups: [
        { label: "كل يوم", defaultOpen: true, items: [
          { href: "/app/admin/tickets", label: "التذاكر", icon: "tickets", count: tickets },
        ]},
        { label: "الحساب", items: [
          { href: "/app/settings", label: "الإعدادات", icon: "settings" },
        ]},
      ],
    };
  }

  const topupsPending = get<any>(`SELECT COUNT(*) c FROM wallet_topups WHERE status = 'pending'`)?.c ?? 0;
  const ordersPending = get<any>(`SELECT COUNT(*) c FROM subscription_orders WHERE status IN ('proof_uploaded','under_review')`)?.c ?? 0;
  const moneyPending = Number(topupsPending) + Number(ordersPending);
  const adminNav = {
    home: "/app/admin",
    groups: [
      { label: "كل يوم", defaultOpen: true, items: [
        { href: "/app/admin", label: "لوحة التحكم", icon: "dashboard" },
        { href: "/app/admin/queue", label: "قائمة الانتظار", icon: "queue", count: queue },
        { href: "/app/admin/users", label: "المستخدمون", icon: "users" },
        { href: "/app/admin/dues", label: "مستحقات المنصة", icon: "wallet", count: moneyPending },
        { href: "/app/admin/tickets", label: "تذاكر الدعم", icon: "tickets" },
      ]},
      { label: "الكتالوج", items: [
        { href: "/app/admin/catalog", label: "صفحة الكتالوج", icon: "catalog" },
        { href: "/app/admin/courses", label: "الكورسات", icon: "courses" },
        { href: "/app/admin/book-orders", label: "طلبات الكتب", icon: "orders" },
        { href: "/app/admin/announcements", label: "الإعلانات", icon: "announce" },
        { href: "/app/admin/events", label: "أحداث التقويم العام", icon: "calendar" },
      ]},
      { label: "الفلوس", items: [
        { href: "/app/admin/subscriptions", label: "الاشتراكات والتحصيل", icon: "layers" },
        { href: "/app/admin/plans", label: "الخطط والأسعار", icon: "percent" },
        { href: "/app/admin/usage", label: "استهلاك المساحة", icon: "chart" },
        { href: "/app/admin/finance", label: "أرباح المنصة", icon: "money" },
        { href: "/app/admin/stats", label: "إحصائيات المنصة", icon: "stats" },
      ]},
      { label: "واتساب", items: [
        { href: "/app/admin/wa-service", label: "إدارة خدمة واتساب", icon: "messages" },
        { href: "/app/admin/whatsapp", label: "واتساب المنصة", icon: "chat" },
        { href: "/app/admin/whatsapp/send", label: "حملة إرسال", icon: "megaphone" },
      ]},
      { label: "النظام", items: [
        { href: "/app/admin/audit", label: "سجل التدقيق", icon: "audit" },
        { href: "/app/admin/support", label: "نصوص صفحة الدعم", icon: "help" },
        { href: "/app/admin/team", label: "حسابات الإدارة", icon: "team" },
        { href: "/app/admin/settings/points", label: "إعدادات النقاط", icon: "points" },
        { href: "/app/admin/password-resets", label: "استعادة كلمة المرور", icon: "key" },
        { href: "/app/settings", label: "الإعدادات", icon: "settings" },
      ]},
    ],
  };
  return { home: adminHomeFor(user), groups: visibleGroups(adminNav.groups, adminAllowedPaths(user)) };
}

export async function AppShell({ user, children, banner }: { user: SessionUser; children: React.ReactNode; banner?: React.ReactNode }) {
  const jar = await cookies();
  const rawTemplate = normalizeTemplate(jar.get(TEMPLATE_COOKIE)?.value);
  const rawPalette = normalizePalette(jar.get(PALETTE_COOKIE)?.value);
  // السمات ميزة خطة: المدرس اللي خطته من غيرها بيشوف الشكل الأساسي، والكوكي القديم بيترجّع.
  const themesOk = themesAllowed(user);
  const template = themesOk ? rawTemplate : DEFAULT_TEMPLATE;
  const resetAppearance = !themesOk && (rawTemplate !== DEFAULT_TEMPLATE || rawPalette !== DEFAULT_PALETTE);
  const { groups, home } = buildNav(user);
  const unread = get<any>(`SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND read_at IS NULL`, user.id)?.c ?? 0;
  const role = user.primary_role;
  const points = get<any>(`SELECT COALESCE(SUM(points),0) p FROM points_ledger WHERE user_id = ?`, user.id)?.p ?? 0;
  // زر المحفظة في الشريط العلوي مربوط بالدور من الأول: كل دور بيفتح محفظته هو،
  // والفريلانسر جاهز من دلوقتي عشان يشتغل أول ما دوره يتبني.
  const walletByRole: Record<string, string> = {
    student: "/app/student/wallet",
    teacher: "/app/teacher/wallet",
    // عضو الفريق مش بيفتح «فلوسي» (بتاعة صاحب الحساب)، فمفيش أيقونة محفظة توديه 404.
    admin: "/app/admin/wallet",
    // دور الدعم مالوش محفظة ولا وصول لصفحة فلوس الإدارة، فمفيش أيقونة أصلاً.
    freelancer: "/app",
  };
  // الحسابات المحدودة بتخصصات (فريق مدرس أو فريق إدارة) مالهاش أيقونة محفظة
  // إلا لو صفحة المحفظة من ضمن المسارات المسموحة ليها.
  const restrictedPaths = adminAllowedPaths(user) ?? teacherAllowedPaths(user);
  const walletHref = walletByRole[role] && (!restrictedPaths || pathAllowed(walletByRole[role], restrictedPaths))
    ? walletByRole[role]
    : undefined;
  const studentWallet = walletHref ? { points, walletHref, walletLabel: "المحفظة" } : {};
  // الشريط العلوي كان بيعرض «المهمة الأولى» من أول عنصر في المنصة كلها، كلام مش صحيح
  // لكل طالب. اتشال لحد ما يبقى ليه مصدر حقيقي (آخر عنصر ناقص للطالب نفسه).
  const ticker = undefined;
  return (
    <AppFrame
      groups={groups}
      homeHref={home}
      template={template}
      banner={<>{resetAppearance ? <AppearanceReset template={DEFAULT_TEMPLATE} palette={DEFAULT_PALETTE} /> : null}{banner}</>}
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

"use client";
import Link from "next/link";
import { ar } from "@/lib/format";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { TableCards } from "./TableCards";
import { BackButton } from "./BackButton";
import { ThemeToggle } from "./ThemeToggle";
import { KashidaText } from "./KashidaText";
import { Menu, X, LogOut, Bell, LifeBuoy, Search, Sparkles, Wallet, ChevronDown, UserRound, Eye } from "lucide-react";
import {
  LayoutDashboard, BookOpen, Search as SearchIcon, Trophy, ClipboardList, Headphones, NotebookPen,
  Users, UserCog, CreditCard, Settings, ShieldCheck, Library, MessageSquare, ClipboardCheck,
  ScrollText, GraduationCap, GitBranch, Receipt, School, BellRing, BarChart3, KeyRound,
} from "lucide-react";

export interface NavItem { href: string; label: string; icon: string; count?: number }
export interface NavGroup { label: string; items: NavItem[] }
export interface FrameUser {
  name: string; roleLabel: string; role: string; phone?: string; avatarUrl?: string;
  unread: number; notificationsHref: string; points?: number; walletLabel?: string; walletHref?: string;
}

const ICONS: Record<string, any> = {
  dashboard: LayoutDashboard, courses: BookOpen, discover: SearchIcon, points: Trophy, results: ClipboardList,
  support: Headphones, mistakes: NotebookPen, students: Users, team: UserCog, payments: CreditCard,
  orders: Wallet, settings: Settings, queue: ShieldCheck, users: Users, catalog: Library,
  tickets: MessageSquare, audit: ScrollText, help: LifeBuoy, academy: School, branches: GitBranch,
  receipts: Receipt, notifications: BellRing, parent: Users, graduation: GraduationCap,
  user: UserRound, eye: Eye, clipboard: ClipboardCheck, stats: BarChart3, key: KeyRound,
};

const ROLE_CLASS: Record<string, string> = {
  student: "role-student", teacher: "role-teacher", teacher_team: "role-teacher",
  academy: "role-academy", admin: "role-admin", support: "role-admin", parent: "role-parent",
};

export function AppFrame({
  groups, user, children, homeHref, ticker, banner,
}: { groups: NavGroup[]; user: FrameUser; children: React.ReactNode; homeHref: string; ticker?: string; banner?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const all = groups.flatMap((g) => g.items);
  const bottom = all.slice(0, 4);
  const initials = user.name.split(" ").slice(0, 2).map((w) => w[0]).join("");
  // اسم الصفحة الحالية: بنجيب أعمق قسم من القائمة، وبعد كده بنسمّي آخر جزء
  // في المسار من خريطة واحدة، عشان صفحة محاضرة أو تقييم ما تتسمّاش «لوحة التحكم».
  const section = all
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const SEG_LABEL: Record<string, string> = {
    courses: "الكورسات", lectures: "المحاضرة", assessments: "التقييم", students: "الطالب",
    orders: "طلبات الاشتراك", payments: "طرق الدفع", team: "الفريق والصلاحيات", wallet: "المحفظة",
    support: "الدعم", whatsapp: "واتساب", announcements: "الإعلانات", profile: "صفحتي العامة",
stats: "الإحصائيات", queue: "قائمة الانتظار", users: "المستخدمون",
    catalog: "الكتالوج التعليمي", money: "الفلوس", audit: "سجل التدقيق",
    settings: "الإعدادات", items: "المحاضرة", attempts: "المحاولة", results: "النتيجة",
    calendar: "التقويم", tasks: "مركز المهام", points: "النقاط والأوائل", mistakes: "دفتر الأخطاء",
  };
  const rest = section && pathname.startsWith(section.href + "/") ? pathname.slice(section.href.length + 1).split("/") : [];
  const deepLabel = rest.length ? SEG_LABEL[rest[0]] : null;
  // عنوان الصفحة في المسار، بيسبق اسم القسم لما الاتنين ما يتطابقوش
  const PAGE_LABEL: Record<string, string> = { "/app/teacher/students": "طلابي", "/app/student/orders": "طلباتي", "/app/student/books": "متجر الكتب", "/app/teacher/books/new": "إضافة كتاب", "/app/teacher/books/orders/": "طلب كتاب" };
  // اسم الصفحة: مطابقة كاملة، وبعدها أطول بادئة معروفة (صفحة طلب جوه طلباتي مثلًا).
  const pageEntry = Object.keys(PAGE_LABEL)
    .sort((a, b) => b.length - a.length)
    .find((k) => { const t = k.replace(/\/$/, ""); return pathname === t || pathname.startsWith(t + "/"); });
  const here = (pageEntry ? PAGE_LABEL[pageEntry] : null) ?? deepLabel ?? section?.label ?? "الرئيسية";
  // العمق: /app/<role>/<section> = مستوى أول (من غير رجوع)، وأي حاجة أعمق بتاخد رجوع.
  const depth = pathname.split("/").filter(Boolean).length;

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    router.push(term ? `/courses?q=${encodeURIComponent(term)}` : "/courses");
  }

  return (
    <div className={`app-frame ${ROLE_CLASS[user.role] ?? "role-student"}`}>
      <aside className={`rail ${open ? "open" : ""}`} aria-label="التنقل الرئيسي">
        <div className="rail-brand">
          <span className="brand-mark">ن</span>
          <div>
            <div style={{ fontWeight: 900, fontSize: "1.05rem" }}>نلمهــا</div>
          </div>
          <button className="btn btn-ghost btn-sm btn-icon mobile-nav" style={{ marginInlineStart: "auto" }} onClick={() => setOpen(false)} aria-label="إغلاق القائمة">
            <X size={18} />
          </button>
        </div>
        <div className="rail-scroll">
        {groups.map((g) => (
          <div key={g.label}>
            <div className="rail-group">{g.label}</div>
            {g.items.map((it) => {
              const Icon = ICONS[it.icon] ?? LayoutDashboard;
              const active = pathname === it.href || (it.href !== homeHref && pathname.startsWith(it.href + "/"));
              return (
                <Link key={it.href} href={it.href} className={`rail-item ${active ? "active" : ""}`} onClick={() => setOpen(false)}>
                  <Icon size={17} />
                  <span>{it.label}</span>
                  {it.count ? <span className="count">{ar(it.count)}</span> : null}
                </Link>
              );
            })}
          </div>
        ))}
        </div>
        <div className="rail-foot">
          {/* الدعم في آخر القايمة مرة واحدة لكل الأدوار، وجنب تسجيل الخروج */}
          <Link href="/app/support" className={`rail-item ${pathname.startsWith("/app/support") ? "active" : ""}`} onClick={() => setOpen(false)}>
            <Headphones size={17} /><span>الدعم</span>
          </Link>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="rail-item" style={{ width: "100%", background: "transparent", border: 0, cursor: "pointer", textAlign: "start" }}>
              <LogOut size={17} /><span>تسجيل الخروج</span>
            </button>
          </form>
        </div>
      </aside>
      {open ? <div className="rail-scrim mobile-nav" onClick={() => setOpen(false)} /> : null}

      <div className="app-body">
        <header className="appbar">
          <div className="appbar-inner">
            <div className="appbar-zone appbar-start">
            <button className="appbar-btn mobile-nav" onClick={() => setOpen(true)} aria-label="فتح القائمة"><Menu size={20} /></button>
            {depth >= 4 ? <BackButton fallback={homeHref} className="appbar-btn appbar-back" label="رجوع" /> : null}
            <Link href={homeHref} className="appbar-crumb">
              <span className="crumb-root">نلمهــا</span>
              <span className="crumb-sep">/</span>
              <span className="crumb-here">{here}</span>
            </Link>
            </div>
            <div className="appbar-zone appbar-mid">
            <form className="appbar-search" onSubmit={submitSearch} role="search">
              <button type="submit" className="search-submit" aria-label="بحث"><Search size={17} className="search-ico" /></button>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن كورس أو مدرس…" aria-label="بحث" />
            </form>
            </div>
            <div className="appbar-zone appbar-end">
            {/* تبديل فاتح/غامق مباشر في الهيدر، طلب المالك، ويحفظ الاختيار */}
            <ThemeToggle />
            <Link href={user.notificationsHref} className="appbar-alert" aria-label="الإشعارات">
              <span className="alert-ico">
                <Bell size={16} />
                {user.unread > 0 ? <span className="alert-dot" /> : null}
              </span>
              <span className="alert-text hide-mobile" suppressHydrationWarning>
                التنبيه <span className="alert-date">{ar(new Date().toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }))}</span>
              </span>
            </Link>
            {user.walletHref ? (
              <Link href={user.walletHref} className="appbar-icon-btn appbar-wallet" title={user.walletLabel ?? "المحفظة"} aria-label={user.walletLabel ?? "المحفظة"}>
                <Wallet size={16} aria-hidden />
              </Link>
            ) : null}
            <Link href={homeHref} className="avatar-ring" aria-label={user.name} title={user.name}>
              {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (initials || "ن")}
            </Link>
            </div>
          </div>
          {ticker ? (
            <div className="appbar-ticker">
              <Sparkles size={14} /> <span className="grow">{ticker}</span>
              <ChevronDown size={14} />
            </div>
          ) : null}
        </header>

        <main className="page-wrap"><TableCards /><KashidaText />{banner}<div key={pathname} className="page-shell">{children}</div></main>
      </div>

      <nav className="bottom-nav" aria-label="تنقل سريع">
        {bottom.map((it) => {
          const Icon = ICONS[it.icon] ?? LayoutDashboard;
          const active = pathname === it.href;
          return (
            <Link key={it.href} href={it.href} className={active ? "active" : ""}>
              <Icon size={20} />
              <span>{it.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

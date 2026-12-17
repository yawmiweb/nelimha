"use client";
import Link from "next/link";
import { ar } from "@/lib/format";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { TableCards } from "./TableCards";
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
  const here = all
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.label ?? "الرئيسية";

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
          <Link href="/app/support" className="rail-item" onClick={() => setOpen(false)}><LifeBuoy size={17} /><span>تواصل مع الدعم</span></Link>
          <Link href="/help" className="rail-item" onClick={() => setOpen(false)}><LifeBuoy size={17} /><span>مركز المساعدة</span></Link>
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
              <span className="kbd-hint hide-mobile">Ctrl K</span>
            </form>
            </div>
            <div className="appbar-zone appbar-end">
            {/* تبديل فاتح/غامق مباشر في الهيدر — طلب المالك، ويحفظ الاختيار */}
            <ThemeToggle />
            {/* على الموبايل الشريط الجانبي مدفون في القائمة، فزرار الخروج لازم يبقى ظاهر في الهيدر */}
            <form action="/api/auth/logout" method="post" className="appbar-logout">
              <button type="submit" className="appbar-icon-btn" aria-label="تسجيل الخروج" title="تسجيل الخروج">
                <LogOut size={16} aria-hidden />
              </button>
            </form>
            <Link href={user.notificationsHref} className="appbar-alert" aria-label="الإشعارات">
              <span className="alert-ico">
                <Bell size={16} />
                {user.unread > 0 ? <span className="alert-dot" /> : null}
              </span>
              <span className="alert-text hide-mobile" suppressHydrationWarning>
                التنبيه <span className="alert-date">{new Date().toLocaleDateString("ar-EG", { day: "numeric", month: "long" })}</span>
              </span>
            </Link>
            {user.walletHref ? (
              <Link href={user.walletHref} className="appbar-chip hide-mobile" title={user.walletLabel ?? "المحفظة"}>
                <Wallet size={15} /> {ar(user.points ?? 0)}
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

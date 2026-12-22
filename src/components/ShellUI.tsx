"use client";
import Link from "next/link";
import { ar } from "@/lib/format";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LogOut, Bell, LifeBuoy, Home } from "@/components/icons";

export interface NavItem { href: string; label: string; shortLabel?: string; icon: string; count?: number; bottom?: boolean }
export interface NavGroup { label: string; items: NavItem[] }
export interface ShellUser { name: string; roleLabel: string; unread: number; notificationsHref: string }

import {
  LayoutDashboard, BookOpen, Search, Trophy, ClipboardList, Headphones, NotebookPen,
  Users, Wallet, UserCog, CreditCard, Settings, ShieldCheck, Library, MessageSquare,
  ScrollText, GraduationCap, GitBranch, Receipt, School, BellRing,
} from "@/components/icons";

const ICONS: Record<string, any> = {
  dashboard: LayoutDashboard, courses: BookOpen, discover: Search, points: Trophy, results: ClipboardList,
  support: Headphones, mistakes: NotebookPen, students: Users, team: UserCog, payments: CreditCard,
  orders: Wallet, settings: Settings, queue: ShieldCheck, users: Users, catalog: Library,
  tickets: MessageSquare, audit: ScrollText, help: LifeBuoy, academy: School, branches: GitBranch,
  receipts: Receipt, notifications: BellRing, parent: Users, graduation: GraduationCap,
};

export function ShellUI({ groups, user, children, homeHref }: { groups: NavGroup[]; user: ShellUser; children: React.ReactNode; homeHref: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const all = groups.flatMap((g) => g.items);
  const bottom = all.slice(0, 4);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="التنقل الرئيسي">
        <div className="brand">
          <span className="brand-mark">ن</span>
          <div>
            <div style={{ fontWeight: 900, fontSize: "1.05rem" }}>نلمها</div>
            <div className="xs" style={{ color: "#7fa79b" }}>{user.roleLabel}</div>
          </div>
          <button className="btn btn-ghost btn-sm mobile-nav" style={{ marginInlineStart: "auto", color: "#c9ded7" }} onClick={() => setOpen(false)} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>
        {groups.map((g) => (
          <div key={g.label}>
            <div className="nav-group-label">{g.label}</div>
            {g.items.map((it) => {
              const Icon = ICONS[it.icon] ?? LayoutDashboard;
              const active = pathname === it.href || (it.href !== homeHref && pathname.startsWith(it.href));
              return (
                <Link key={it.href} href={it.href} className={`nav-item ${active ? "active" : ""}`} onClick={() => setOpen(false)}>
                  <Icon size={17} />
                  <span>{it.label}</span>
                  {it.count ? <span className="count">{ar(it.count)}</span> : null}
                </Link>
              );
            })}
          </div>
        ))}
        <div style={{ marginTop: "auto", paddingTop: 14 }}>
          <Link href="/app/support" className="nav-item"><Headphones size={17} /><span>الدعم</span></Link>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="nav-item" style={{ width: "100%", background: "transparent", border: 0, cursor: "pointer", textAlign: "start" }}>
              <LogOut size={17} /><span>تسجيل الخروج</span>
            </button>
          </form>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="btn btn-ghost btn-sm mobile-nav" onClick={() => setOpen(true)} aria-label="فتح القائمة"><Menu size={20} /></button>
          <Link href={homeHref} className="row gap-6 small strong hide-mobile" style={{ color: "var(--muted)" }}>
            <Home size={15} /> {user.roleLabel}
          </Link>
          <div className="row gap-12" style={{ marginInlineStart: "auto" }}>
            <Link href={user.notificationsHref} className="btn btn-ghost btn-sm" aria-label="الإشعارات" style={{ position: "relative" }}>
              <Bell size={18} />
              {user.unread > 0 ? (
                <span style={{ position: "absolute", top: 2, insetInlineEnd: 2, background: "var(--danger)", color: "#fff", borderRadius: 999, fontSize: 10, padding: "0 5px", fontWeight: 800 }}>{user.unread}</span>
              ) : null}
            </Link>
            <div className="row gap-8">
              <span className="avatar">{user.name.split(" ").slice(0, 2).map((w) => w[0]).join("")}</span>
              <span className="small strong hide-mobile">{user.name}</span>
            </div>
          </div>
        </header>
        {children}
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

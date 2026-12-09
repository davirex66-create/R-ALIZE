"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell, Bookmark, Compass, FileSearch, FileText, Globe2, Home, Info, Mail, MessagesSquare,
  Scale, Settings, Shield, TrendingUp, User as UserIcon, Users, LogIn, LogOut,
} from "lucide-react";
import { Logo } from "../brand/Logo";
import { useI18n } from "../I18nProvider";
import { PrefSwitchers } from "./PrefSwitchers";
import { logoutAction } from "@/app/actions/auth";

export interface NavUser {
  handle: string;
  displayName: string;
  canModerate: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  suspended: boolean;
}

export function LeftNav({ user, theme }: { user: NavUser | null; theme: "dark" | "light" }) {
  const { t } = useI18n();
  const path = usePathname();
  const items = [
    { href: "/", label: t.nav.home, icon: Home },
    { href: "/explore", label: t.nav.explore, icon: Compass },
    { href: "/now", label: t.nav.now, icon: Globe2 },
    { href: "/articles", label: t.nav.articles, icon: FileText },
    { href: "/debates", label: t.nav.debates, icon: MessagesSquare },
    { href: "/investigations", label: t.nav.investigations, icon: FileSearch },
    { href: "/c", label: t.nav.communities, icon: Users },
    { href: "/trending", label: t.nav.trending, icon: TrendingUp },
    { href: "/counterpoints", label: t.nav.counterpoints, icon: Scale },
    { href: "/saved", label: t.nav.saved, icon: Bookmark, auth: true },
    { href: "/notifications", label: t.nav.notifications, icon: Bell, auth: true, count: user?.unreadNotifications },
    { href: "/messages", label: t.nav.messages, icon: Mail, auth: true, count: user?.unreadMessages },
    { href: user ? `/u/${user.handle}` : "/login", label: t.nav.profile, icon: UserIcon, auth: true },
    { href: "/settings", label: t.nav.settings, icon: Settings, auth: true },
    { href: "/about", label: t.nav.about, icon: Info },
  ];
  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

  return (
    <nav aria-label={t.nav.primary} className="flex h-full flex-col">
      <Link href="/" className="block px-3 pb-1 pt-5" aria-label={`RƎALIZE. — ${t.nav.home}`}>
        <Logo />
      </Link>
      <p className="px-3 pb-4 font-mono text-[0.625rem] uppercase tracking-[0.2em] text-fg-3">{t.brand.slogan}</p>
      <ul className="flex-1 space-y-px overflow-y-auto no-scrollbar">
        {items
          .filter((i) => !i.auth || user || i.href === "/login")
          .map((i) => {
            const active = isActive(i.href);
            const Icon = i.icon;
            return (
              <li key={i.href + i.label}>
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={`group flex items-center gap-3 border-l-2 px-3 py-[0.4375rem] text-[0.875rem] transition-colors ${
                    active ? "border-accent bg-bg-2 font-semibold text-fg" : "border-transparent text-fg-2 hover:bg-bg-2 hover:text-fg"
                  }`}
                >
                  <Icon size={17} strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
                  <span className="flex-1">{i.label}</span>
                  {!!i.count && (
                    <span className="min-w-5 bg-accent-strong px-1 text-center font-mono text-[0.625rem] text-white" aria-label={`${i.count}`}>
                      {i.count > 99 ? "99+" : i.count}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        {user?.canModerate && (
          <li>
            <Link
              href="/admin"
              aria-current={isActive("/admin") ? "page" : undefined}
              className={`flex items-center gap-3 border-l-2 px-3 py-[0.4375rem] text-[0.875rem] ${isActive("/admin") ? "border-accent bg-bg-2 font-semibold" : "border-transparent text-fg-2 hover:bg-bg-2 hover:text-fg"}`}
            >
              <Shield size={17} strokeWidth={1.75} aria-hidden="true" />
              {t.nav.admin}
            </Link>
          </li>
        )}
      </ul>
      <div className="px-3 py-3">
        <Link href={user ? "/publish" : "/login?next=/publish"} className="btn btn-primary w-full !min-h-11 text-[0.9375rem]">
          {t.nav.publish}
        </Link>
      </div>
      <div className="space-y-3 border-t border-line px-3 py-3">
        {user ? (
          <div className="flex items-center gap-2">
            <Link href={`/u/${user.handle}`} className="flex min-w-0 flex-1 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-fg font-display font-bold text-bg" aria-hidden="true">
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[0.8125rem] font-semibold">{user.displayName}</span>
                <span className="block truncate font-mono text-[0.6875rem] text-fg-3">@{user.handle}</span>
              </span>
            </Link>
            <form action={logoutAction}>
              <button className="btn btn-ghost btn-sm !px-2" aria-label={t.nav.logout} title={t.nav.logout}>
                <LogOut size={15} />
              </button>
            </form>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Link href="/login" className="btn btn-sm !px-1 !text-[0.6875rem]">
              <LogIn size={13} /> {t.nav.login}
            </Link>
            <Link href="/register" className="btn btn-sm !px-1 !text-[0.6875rem]">
              {t.nav.register}
            </Link>
          </div>
        )}
        <PrefSwitchers theme={theme} />
      </div>
    </nav>
  );
}

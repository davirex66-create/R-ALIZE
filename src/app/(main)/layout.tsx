import { getCurrentUser } from "@/lib/auth/session";
import { isEditor, isModerator } from "@/lib/auth/permissions";
import { db } from "@/lib/db/store";
import { getDict, getLocale, getTheme } from "@/lib/i18n";
import { LeftNav, type NavUser } from "@/components/shell/LeftNav";
import { RightRail } from "@/components/shell/RightRail";
import { MobileBar } from "@/components/shell/MobileBar";
import { ContextToggle } from "@/components/shell/ContextToggle";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const [user, t, locale, theme] = await Promise.all([getCurrentUser(), getDict(), getLocale(), getTheme()]);
  const d = db();
  const navUser: NavUser | null = user
    ? {
        handle: user.handle,
        displayName: user.displayName,
        canModerate: isModerator(user) || isEditor(user),
        unreadNotifications: d.notifications.filter((n) => n.userId === user.id && !n.read).length,
        unreadMessages: d.messages.filter((m) => !m.readBy.includes(user.id) && d.conversations.some((c) => c.id === m.conversationId && c.participantIds.includes(user.id))).length,
        suspended: user.status === "suspended",
      }
    : null;
  const announcement = d.announcements.find((a) => a.active);

  return (
    <div className="mx-auto flex min-h-screen max-w-[1440px]">
      <aside id="left-nav" className="sticky top-0 hidden h-screen w-[232px] shrink-0 border-r border-line md:block">
        <LeftNav user={navUser} theme={theme} />
      </aside>
      <div className="min-w-0 flex-1 pb-20 md:pb-0">
        {announcement && (
          <div role="status" className="border-b border-line bg-bg-2 px-4 py-2 font-mono text-[0.6875rem] uppercase tracking-wider text-fg-2">
            <span className="text-accent">■</span> {announcement.text}
          </div>
        )}
        {navUser?.suspended && (
          <div role="alert" className="border-b border-accent bg-bg-2 px-4 py-2 text-sm">
            {t.auth.suspended} · <a href="/settings?tab=sanctions" className="underline">{t.settings.sanctions}</a>
          </div>
        )}
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
      </div>
      <aside id="context-panel" aria-label={t.nav.context} className="sticky top-0 hidden h-screen w-[320px] shrink-0 overflow-y-auto border-l border-line px-5 no-scrollbar xl:block">
        <RightRail t={t} locale={locale} />
      </aside>
      <MobileBar loggedIn={!!user} unread={navUser?.unreadNotifications ?? 0} />
      <ContextToggle />
    </div>
  );
}

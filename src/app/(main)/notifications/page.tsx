import Link from "next/link";
import { redirect } from "next/navigation";
import { markNotificationsReadAction } from "@/app/actions/social";
import { SubmitButton } from "@/components/forms/Form";
import { EmptyState } from "@/components/post/PostCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { relTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "Notificaciones", robots: { index: false } };

const ICON: Record<string, string> = { reply: "↳", mention: "@", follow: "+", counterpoint: "↔", source: "§", claim: "?", moderation: "⚑", appeal: "⚖", message: "✉" };

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/notifications");
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const list = db()
    .notifications.filter((n) => n.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100);
  return (
    <div className="mx-auto max-w-[780px]">
      <PageHeader title={t.notifications.title}>
        {list.some((n) => !n.read) && (
          <form action={markNotificationsReadAction}>
            <SubmitButton className="btn btn-sm">{t.notifications.markAll}</SubmitButton>
          </form>
        )}
      </PageHeader>
      {list.length === 0 ? (
        <EmptyState>{t.notifications.empty}</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((n) => (
            <li key={n.id} className={n.read ? "" : "bg-bg-2"}>
              <Link href={n.href} className="flex gap-4 px-4 py-4 hover:bg-bg-2 sm:px-6">
                <span className={`w-6 shrink-0 text-center font-mono text-lg ${n.read ? "text-fg-3" : "text-accent"}`} aria-hidden="true">
                  {ICON[n.type] ?? "•"}
                </span>
                <span className="flex-1">
                  <span className="block text-[0.9375rem]">{n.text}</span>
                  <span className="meta">{relTime(n.createdAt, locale)}</span>
                </span>
                {!n.read && <span className="sr-only">(nuevo)</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

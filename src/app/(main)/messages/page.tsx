import Link from "next/link";
import { redirect } from "next/navigation";
import { startConversationAction } from "@/app/actions/social";
import { SubmitButton } from "@/components/forms/Form";
import { EmptyState } from "@/components/post/PostCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { relTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "Mensajes", robots: { index: false } };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/messages");
  const { error } = await searchParams;
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const d = db();
  const convs = d.conversations.filter((c) => c.participantIds.includes(user.id)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div className="mx-auto max-w-[780px]">
      <PageHeader title={t.messages.title} intro={t.messages.notice}>
        <form action={startConversationAction} className="flex max-w-md gap-2">
          <label htmlFor="to" className="sr-only">
            {t.messages.new}
          </label>
          <input id="to" name="handle" className="input font-mono" placeholder={t.messages.new} required />
          <SubmitButton className="btn">{t.messages.start}</SubmitButton>
        </form>
        {error && <p className="field-error">{t.common.notFound}</p>}
      </PageHeader>
      {convs.length === 0 ? (
        <EmptyState>{t.messages.empty}</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {convs.map((c) => {
            const other = d.users.find((u) => u.id === c.participantIds.find((p) => p !== user.id));
            const msgs = d.messages.filter((m) => m.conversationId === c.id);
            const last = msgs[msgs.length - 1];
            const unread = msgs.filter((m) => !m.readBy.includes(user.id)).length;
            return (
              <li key={c.id}>
                <Link href={`/messages/${c.id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-bg-2 sm:px-6">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-fg font-display font-bold text-bg" aria-hidden="true">
                    {other?.displayName.slice(0, 1) ?? "?"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {other?.displayName ?? "[—]"} <span className="font-mono text-[0.75rem] font-normal text-fg-3">@{other?.handle}</span>
                    </span>
                    <span className="block truncate text-sm text-fg-2">{last?.body ?? "—"}</span>
                  </span>
                  <span className="text-right">
                    <span className="meta block">{relTime(c.updatedAt, locale)}</span>
                    {unread > 0 && <span className="mt-1 inline-block bg-accent-strong px-1.5 font-mono text-[0.625rem] text-white">{unread}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

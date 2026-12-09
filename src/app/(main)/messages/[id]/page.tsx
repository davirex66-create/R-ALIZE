import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { db, mutate } from "@/lib/db/store";
import { fmtDateTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";
import { MessageForm } from "./MessageForm";

export const metadata = { title: "Mensajes", robots: { index: false } };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/messages");
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const d = db();
  const conv = d.conversations.find((c) => c.id === id);
  // Solo los participantes pueden leer una conversación.
  if (!conv || !conv.participantIds.includes(user.id)) notFound();
  const msgs = d.messages.filter((m) => m.conversationId === conv.id);
  if (msgs.some((m) => !m.readBy.includes(user.id)))
    await mutate(() => {
      for (const m of msgs) if (!m.readBy.includes(user.id)) m.readBy.push(user.id);
      for (const n of d.notifications) if (n.userId === user.id && n.href === `/messages/${conv.id}`) n.read = true;
    });
  const other = d.users.find((u) => u.id === conv.participantIds.find((p) => p !== user.id));
  return (
    <div className="mx-auto flex max-w-[780px] flex-col" style={{ minHeight: "calc(100vh - 2rem)" }}>
      <header className="flex items-center gap-3 border-b-[3px] border-fg px-4 py-4 sm:px-6">
        <Link href="/messages" className="btn btn-sm btn-ghost" aria-label={t.messages.title}>
          ←
        </Link>
        <h1 className="font-display text-xl font-bold">
          {other?.displayName ?? "[—]"}{" "}
          {other && (
            <Link href={`/u/${other.handle}`} className="font-mono text-sm font-normal text-fg-3 hover:underline">
              @{other.handle}
            </Link>
          )}
        </h1>
      </header>
      <ol className="flex-1 space-y-3 px-4 py-6 sm:px-6" aria-live="polite">
        {msgs.map((m) => {
          const mine = m.senderId === user.id;
          return (
            <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] border px-3 py-2 ${mine ? "border-fg bg-fg text-bg" : "border-line bg-bg-2"}`}>
                <p className="whitespace-pre-line text-[0.9375rem]">{m.body}</p>
                <time className={`mt-1 block font-mono text-[0.625rem] ${mine ? "text-bg/70" : "text-fg-3"}`} dateTime={m.createdAt}>
                  {fmtDateTime(m.createdAt, locale)}
                </time>
              </div>
            </li>
          );
        })}
        {msgs.length === 0 && <li className="text-center text-fg-3">—</li>}
      </ol>
      <div className="sticky bottom-14 border-t border-line bg-bg px-4 py-3 sm:px-6 md:bottom-0">
        <MessageForm conversationId={conv.id} />
        <p className="mt-2 text-[0.6875rem] text-fg-3">{t.messages.notice}</p>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { isModerator } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { fmtDateTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";
import { htmlToText } from "@/lib/util";
import { ModerateForm } from "../AdminForms";

export const metadata: Metadata = { title: "Moderar", robots: { index: false } };

export default async function ModeratePage({ searchParams }: { searchParams: Promise<{ type?: string; id?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  if (!isModerator(user))
    return (
      <div className="mx-auto max-w-[780px]">
        <PageHeader title={t.admin.title} intro={t.admin.noAccess} />
      </div>
    );
  const { type, id } = await searchParams;
  const d = db();
  let title = "";
  let preview = "";
  let href: string | undefined;
  let actions: string[] = [];
  let affected: string | undefined;
  if (type === "post") {
    const p = d.posts.find((x) => x.id === id);
    if (!p) notFound();
    title = p.title;
    preview = htmlToText(p.body).slice(0, 600);
    href = `/p/${p.slug}`;
    affected = p.authorId;
    actions = ["add_context", "mark_sensitive", p.status === "hidden" ? "restore_post" : "hide_post", p.locked ? "unlock_post" : "lock_post"];
  } else if (type === "comment") {
    const c = d.comments.find((x) => x.id === id);
    if (!c) notFound();
    title = "Comentario";
    preview = c.body;
    affected = c.authorId;
    actions = [c.status === "hidden" ? "restore_comment" : "hide_comment"];
  } else if (type === "user") {
    const u = d.users.find((x) => x.id === id);
    if (!u) notFound();
    title = `@${u.handle}`;
    preview = u.bio;
    href = `/u/${u.handle}`;
    affected = u.id;
    actions = [u.status === "suspended" ? "unsuspend_user" : "suspend_user"];
  } else notFound();
  const history = d.moderationActions.filter((a) => a.targetId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="mx-auto max-w-[860px]">
      <PageHeader kicker={`${t.nav.admin} · ${type}`} title={title.slice(0, 90)}>
        <Link href="/admin" className="btn btn-sm">
          ← {t.admin.title}
        </Link>
      </PageHeader>
      <div className="space-y-8 px-4 py-6 sm:px-6">
        {preview && <blockquote className="border-l-2 border-line-strong pl-4 font-serif text-fg-2">{preview}</blockquote>}
        {href && (
          <Link href={href} className="meta underline" target="_blank">
            {href}
          </Link>
        )}
        {affected === user.id ? (
          <p className="text-accent">No puedes moderar tu propio contenido (conflicto de interés).</p>
        ) : (
          <section>
            <h2 className="section-title mb-4">Decisión</h2>
            <ModerateForm targetId={id!} actions={actions} />
          </section>
        )}
        <section>
          <h2 className="section-title">Historial</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {history.map((a) => (
              <li key={a.id} className="py-2">
                <span className="font-mono text-[0.75rem] text-fg-3">{fmtDateTime(a.createdAt, locale)}</span> <span className="font-mono text-accent">{a.action}</span> — {a.reason}
                {a.reversedAt && <span className="text-ok"> (revertida)</span>}
              </li>
            ))}
            {history.length === 0 && <li className="py-2 text-fg-2">{t.common.empty}</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

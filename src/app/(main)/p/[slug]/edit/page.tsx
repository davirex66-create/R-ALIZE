import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Composer, type ComposerInitial } from "@/components/editor/Composer";
import { SubmitButton } from "@/components/forms/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { deletePostAction, restoreVersionAction } from "@/app/actions/posts";
import { canEditPost } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { composerContext } from "@/lib/composer";
import { db } from "@/lib/db/store";
import { fmtDateTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Editar", robots: { index: false } };

export default async function EditPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string; restored?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/p/${slug}/edit`);
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const d = db();
  const post = d.posts.find((p) => p.slug === slug);
  if (!post || !canEditPost(user, post)) notFound();
  const versions = d.postVersions.filter((v) => v.postId === post.id).reverse();
  const parent = post.counterpointOf ? d.posts.find((p) => p.id === post.counterpointOf) : undefined;
  const isDraft = post.status === "draft";

  const initial: ComposerInitial = {
    id: post.id,
    kind: post.kind,
    title: post.title,
    subtitle: post.subtitle ?? "",
    body: post.body,
    community: d.communities.find((c) => c.id === post.communityId)?.slug ?? "random",
    tags: post.tags.join(", "),
    nature: post.nature,
    identity: post.identityMode === "pseudonym" && post.pseudonymId ? `pseudonym:${post.pseudonymId}` : post.identityMode,
    coverUrl: post.coverUrl ?? "",
    coverCaption: post.coverCaption ?? "",
    sensitive: post.sensitive ?? "",
    publishAt: isDraft ? post.publishAt.slice(0, 16) : "",
    lang: post.lang,
    debateClaim: post.debateClaim ?? "",
    hypothesis: post.investigation?.hypothesis ?? "",
    context: post.investigation?.context ?? "",
    openQuestions: post.investigation?.openQuestions.join("\n") ?? "",
    pollOptions: post.poll?.options.map((o) => o.label) ?? [],
    footnotes: post.footnotes,
    eventId: post.eventId ?? "",
    counterpointOf: parent ? { id: parent.id, title: parent.title, slug: parent.slug } : undefined,
    isDraft,
  };

  return (
    <div className="mx-auto max-w-[860px]">
      <PageHeader kicker={`${t.common.edit} · ${t.kind[post.kind]}`} title={isDraft ? t.post.draft : post.title.slice(0, 80)}>
        <Link href={`/p/${post.slug}`} className="btn btn-sm">
          ← {t.common.readMore}
        </Link>
      </PageHeader>
      {(sp.saved || sp.restored) && (
        <p role="status" className="border-b border-line bg-bg-2 px-6 py-2 text-sm text-ok">
          ✓ {t.settings.saved}
        </p>
      )}
      <div className="p-4 sm:p-6">
        <Composer initial={initial} {...composerContext(user, t)} />

        <section className="mt-12 border-t-[3px] border-fg pt-3">
          <h2 className="font-display text-xl font-bold uppercase">{t.composer.versionHistory}</h2>
          <ol className="mt-3 divide-y divide-line">
            {versions.map((v, i) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div>
                  <span className="meta">{fmtDateTime(v.createdAt, locale)}</span>
                  <p className="text-sm">
                    {v.note} {i === 0 && <span className="tag !py-0">actual</span>}
                  </p>
                </div>
                {i > 0 && (
                  <form action={restoreVersionAction}>
                    <input type="hidden" name="postId" value={post.id} />
                    <input type="hidden" name="versionId" value={v.id} />
                    <SubmitButton className="btn btn-sm">{t.composer.restore}</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12 border border-accent p-4">
          <h2 className="font-display font-bold uppercase text-accent">{t.common.delete}</h2>
          <p className="mt-1 text-sm text-fg-2">{locale === "es" ? "Elimina la publicación, sus comentarios, fuentes y versiones. No se puede deshacer." : "Deletes the post, its comments, sources and versions. This cannot be undone."}</p>
          <form action={deletePostAction} className="mt-3">
            <input type="hidden" name="postId" value={post.id} />
            <label className="mb-3 flex items-center gap-2 text-sm">
              <input type="checkbox" required className="h-4 w-4 accent-[var(--accent)]" />
              {locale === "es" ? "Entiendo que no se puede deshacer" : "I understand this cannot be undone"}
            </label>
            <SubmitButton className="btn btn-sm !border-accent !text-accent">{t.common.delete}</SubmitButton>
          </form>
        </section>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Scale } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { canEditPost, canViewPost, isModerator } from "@/lib/auth/permissions";
import { db } from "@/lib/db/store";
import type { Comment, Post } from "@/lib/db/types";
import { analyzeHtml } from "@/lib/domain/critical";
import { withHeadingIds } from "@/lib/domain/toc";
import { authorOfComment, isPublic, toCard } from "@/lib/domain/view";
import { fmtDate, fmtDateTime, relTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";
import { AuthorName, Avatar } from "@/components/ui/Author";
import { DemoBadge, NatureBadge, SourceStatusBadge } from "@/components/ui/Badges";
import { Cover } from "@/components/post/PostCard";
import { CriticalBody } from "@/components/post/CriticalMode";
import { FocusToggle, ReadingProgress, ReadTracker } from "@/components/post/Reader";
import { ReactionBar } from "@/components/post/ReactionBar";
import { BookmarkButton, SensitiveGate, ShareButton } from "@/components/post/PostActions";
import { ReportForm } from "@/components/post/PostForms";
import { CommentsSection, type CommentView, type IdentityOption } from "@/components/post/Comments";
import { ArgumentMap, CorrectionsSection, InvestigationView, OtherSide, PollView, SectionTitle, SourcesSection } from "@/components/post/Sections";

type Params = { params: Promise<{ slug: string }> };

function findPost(slug: string) {
  return db().posts.find((p) => p.slug === slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = findPost(slug);
  if (!p || !isPublic(p)) return { title: "404", robots: { index: false } };
  return {
    title: p.title,
    description: p.excerpt,
    alternates: { canonical: `/p/${p.slug}` },
    openGraph: { type: "article", title: p.title, description: p.excerpt, publishedTime: p.publishAt, modifiedTime: p.updatedAt, tags: p.tags, images: p.coverUrl ? [{ url: p.coverUrl }] : undefined },
    robots: p.isDemo ? { index: false } : undefined,
  };
}

const QUALITY = new Set(["well_argued", "informative", "adds_context", "made_me_think"]);

export default async function PostPage({ params }: Params) {
  const { slug } = await params;
  const [t, locale, user] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const d = db();
  const post = findPost(slug);
  if (!post || !canViewPost(user, post)) notFound();

  const card = toCard(post);
  const isAuthor = canEditPost(user, post);
  const loggedIn = !!user && user.status === "active";
  const settings = user ? d.settings.find((s) => s.userId === user.id) : undefined;
  const community = d.communities.find((c) => c.id === post.communityId);
  const sources = d.sources.filter((s) => s.postId === post.id);
  const claims = d.claims.filter((c) => c.postId === post.id);
  const comments = d.comments.filter((c) => c.postId === post.id);
  const corrections = d.corrections.filter((c) => c.postId === post.id);
  const versions = d.postVersions.filter((v) => v.postId === post.id);
  const parent = post.counterpointOf ? d.posts.find((p) => p.id === post.counterpointOf) : undefined;
  const event = post.eventId ? d.events.find((e) => e.id === post.eventId) : undefined;
  const counterpoints = d.posts.filter((p) => p.counterpointOf === post.id && isPublic(p)).map(toCard);
  const myReactions = user ? d.reactions.filter((r) => r.userId === user.id && r.targetId === post.id).map((r) => r.type) : [];
  const saved = !!user && d.bookmarks.some((b) => b.userId === user.id && b.targetId === post.id);
  const isLong = ["article", "investigation", "counterpoint", "debate"].includes(post.kind);
  const { html, toc } = withHeadingIds(post.body);
  const analysis = analyzeHtml(post.body);

  // Comentarios: proyección pública + puntuación de relevancia argumentativa.
  const replyCount = (id: string) => comments.filter((c) => c.parentId === id).length;
  const commentViews: CommentView[] = comments.map((c: Comment) => {
    const rs = d.reactions.filter((r) => r.targetId === c.id);
    const counts: CommentView["counts"] = {};
    for (const r of rs) counts[r.type] = (counts[r.type] ?? 0) + 1;
    const quality = rs.filter((r) => QUALITY.has(r.type)).length;
    const score = quality * 2 + (["argument", "counterargument", "evidence", "correction"].includes(c.kind) ? 2 : 0) + (c.sourceUrl ? 2 : 0) + replyCount(c.id) + (c.quote ? 1 : 0);
    return {
      id: c.id,
      parentId: c.parentId,
      author: authorOfComment(c, post),
      body: c.status === "visible" ? c.body : "",
      kind: c.kind,
      stance: c.stance,
      quote: c.status === "visible" ? c.quote : undefined,
      sourceUrl: c.status === "visible" ? c.sourceUrl : undefined,
      createdAt: c.createdAt,
      when: relTime(c.createdAt, locale),
      edits: c.status === "visible" ? c.edits : [],
      status: c.status,
      hiddenReason: c.hiddenReason,
      counts,
      mine: user ? rs.filter((r) => r.userId === user.id).map((r) => r.type) : [],
      isMine: !!user && c.authorId === user.id,
      saved: !!user && d.bookmarks.some((b) => b.userId === user.id && b.targetId === c.id),
      score,
    };
  });

  const identities: IdentityOption[] = user
    ? [
        { value: "profile", label: `${t.identity.profile} (@${user.handle})` },
        ...d.pseudonyms.filter((p) => p.ownerId === user.id).map((p) => ({ value: `pseudonym:${p.id}`, label: `${t.identity.pseudonym}: ~${p.handle}` })),
        { value: "anonymous", label: t.identity.anonymous },
      ]
    : [];

  const related = d.posts
    .filter((p) => p.id !== post.id && isPublic(p) && (p.communityId === post.communityId || p.tags.some((tg) => post.tags.includes(tg))))
    .slice(0, 4)
    .map(toCard);

  const notice =
    post.nature === "testimony" || post.kind === "testimony" ? t.post.testimonyNotice : post.nature === "satire" ? t.post.satireNotice : post.nature === "hypothesis" ? t.post.hypothesisNotice : null;
  const future = Date.parse(post.publishAt) > Date.now();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": post.kind === "article" || post.kind === "investigation" ? "NewsArticle" : "DiscussionForumPosting",
    headline: post.title,
    datePublished: post.publishAt,
    dateModified: post.updatedAt,
    author: card.author.mode === "profile" ? { "@type": "Person", name: card.author.name } : { "@type": "Person", name: "Anonymous" },
    publisher: { "@type": "Organization", name: "RƎALIZE." },
  };

  const body = (
    <CriticalBody
      html={html}
      analysis={analysis}
      dropcap={isLong && post.kind !== "debate"}
      sources={sources.map((s) => ({ title: s.title, type: t.sourceType[s.type], stance: t.sourceStance[s.stance] }))}
      claims={claims.map((c) => ({ quote: c.quote, question: c.question }))}
    />
  );

  return (
    <div className="mx-auto max-w-[860px]">
      {isLong && <ReadingProgress />}
      <ReadTracker postId={post.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {(post.status !== "published" || future) && (
        <p role="status" className="border-b border-warn bg-bg-2 px-6 py-2 font-mono text-[0.75rem] text-warn">
          {post.status === "draft" ? t.post.draft : post.status === "hidden" ? `${t.common.hidden}: ${post.hiddenReason ?? ""}` : `${t.post.scheduled}: ${fmtDateTime(post.publishAt, locale)}`}
        </p>
      )}

      <article className="px-4 pb-10 pt-8 sm:px-8" aria-labelledby="post-title">
        <header>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="kicker kicker-accent">{t.kind[post.kind]}</span>
            <Link href={`/c/${community?.slug}`} className="font-mono text-[0.75rem] text-fg-2 hover:text-fg">
              /{community?.slug}/
            </Link>
            <NatureBadge nature={post.nature} t={t} />
            {post.isDemo && <DemoBadge t={t} />}
          </div>
          {parent && (
            <p className="mt-4 flex items-center gap-2 border-l-2 border-accent pl-3 text-[0.875rem] text-fg-2">
              <Scale size={14} aria-hidden="true" /> {t.post.counterpointTo}{" "}
              <Link href={`/p/${parent.slug}`} className="font-semibold text-fg underline decoration-accent underline-offset-2">
                {parent.title}
              </Link>
            </p>
          )}
          {event && (
            <p className="mt-3 font-mono text-[0.75rem] text-fg-2">
              WORLD NOW · {t.post.event}:{" "}
              <Link href={`/now/${event.slug}`} className="underline">
                {event.title}
              </Link>
            </p>
          )}
          <h1 id="post-title" className={`mt-4 font-display font-bold tracking-[-0.03em] ${post.kind === "quick" ? "text-[1.75rem] leading-tight" : "text-[clamp(2.1rem,5.4vw,3.75rem)] leading-[1.0]"}`}>
            {post.kind === "quick" ? null : post.title}
            {post.kind === "quick" && <span className="sr-only">{post.title}</span>}
          </h1>
          {post.subtitle && <p className="mt-4 max-w-[40rem] font-serif text-[1.25rem] leading-relaxed text-fg-2">{post.subtitle}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line py-3">
            <span className="flex items-center gap-2">
              <Avatar author={card.author} size={32} />
              <AuthorName author={card.author} t={t} showCred />
            </span>
            <time dateTime={post.publishAt} className="meta">
              {fmtDate(post.publishAt, locale, { day: "numeric", month: "long", year: "numeric" })}
            </time>
            {post.updatedAt !== post.createdAt && (
              <span className="meta">
                {t.common.updated} {relTime(post.updatedAt, locale)}
              </span>
            )}
            {isLong && (
              <span className="meta">
                {post.readingMinutes} {t.common.minRead} · {post.wordCount} {t.composer.words}
              </span>
            )}
            <a href="#sources">
              <SourceStatusBadge status={card.sourceStatus} count={sources.length} t={t} />
            </a>
          </div>
        </header>

        {notice && <p className="mt-5 border-l-2 border-warn bg-bg-2 px-4 py-3 text-[0.875rem]">{notice}</p>}
        {post.contextNote && (
          <aside className="mt-5 border border-line-strong bg-bg-2 p-4" aria-label={t.post.contextNote}>
            <p className="kicker">{t.post.contextNote}</p>
            <p className="mt-1 text-[0.9375rem]">{post.contextNote.text}</p>
            <Link href="/transparency" className="meta mt-1 inline-block underline">
              {t.footer.transparency} →
            </Link>
          </aside>
        )}

        {post.coverUrl && (
          <figure className="-mx-4 mt-8 sm:mx-0">
            <Cover src={post.coverUrl} alt={post.coverCaption ?? ""} className="aspect-[16/9] border-y border-line sm:border" priority />
            {post.coverCaption && <figcaption className="mt-2 px-4 font-mono text-[0.6875rem] text-fg-3 sm:px-0">{post.coverCaption}</figcaption>}
          </figure>
        )}

        <div className={`mt-10 ${toc.length > 1 ? "lg:grid lg:grid-cols-[180px_1fr] lg:gap-10" : ""}`}>
          {toc.length > 1 && (
            <nav aria-label={t.post.toc} className="hide-in-focus mb-8 lg:mb-0">
              <div className="lg:sticky lg:top-8">
                <p className="kicker mb-2">{t.post.toc}</p>
                <ol className="space-y-1.5 border-l border-line text-[0.8125rem]">
                  {toc.map((h) => (
                    <li key={h.id} className={h.level === 3 ? "pl-6" : "pl-3"}>
                      <a href={`#${h.id}`} className="text-fg-2 hover:text-fg">
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>
          )}
          <div id="article-body" className="min-w-0">
            {post.kind === "debate" && post.debateClaim && <ArgumentMap claim={post.debateClaim} comments={comments} t={t} />}
            {post.sensitive ? (
              <SensitiveGate reason={post.sensitive} bypass={!!settings?.showSensitive}>
                {body}
              </SensitiveGate>
            ) : (
              body
            )}
            {post.kind === "investigation" && post.investigation && (
              <InvestigationView post={post} updates={d.investigationUpdates.filter((u) => u.postId === post.id)} t={t} locale={locale} isAuthor={isAuthor} />
            )}
            {post.kind === "poll" && post.poll && (
              <PollView
                post={post}
                votes={Object.fromEntries(post.poll.options.map((o) => [o.id, d.pollVotes.filter((v) => v.postId === post.id && v.optionId === o.id).length]))}
                myVote={user ? d.pollVotes.find((v) => v.postId === post.id && v.userId === user.id)?.optionId : undefined}
                t={t}
                loggedIn={loggedIn}
              />
            )}
            {post.footnotes.length > 0 && (
              <section className="mt-10 border-t border-line pt-4" aria-label={t.post.footnotes}>
                <h2 className="kicker mb-2">{t.post.footnotes}</h2>
                <ol className="space-y-1 text-[0.875rem] text-fg-2">
                  {post.footnotes.map((f) => (
                    <li key={f.n} id={`fn-${f.n}`}>
                      <sup className="font-mono text-accent">[{f.n}]</sup> {f.text}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {post.tags.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-1.5">
                {post.tags.map((tg) => (
                  <li key={tg}>
                    <Link href={`/search?q=${encodeURIComponent(tg)}`} className="tag hover:border-fg">
                      #{tg}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Barra de interacción */}
        <div className="mt-10 space-y-3 border-y border-line py-4">
          <ReactionBar targetType="post" targetId={post.id} counts={card.counts.reactions} mine={myReactions} loggedIn={loggedIn} own={isAuthor} />
          <p className="text-[0.6875rem] text-fg-3">{t.reaction.note}</p>
          <div className="flex flex-wrap items-center gap-1">
            <BookmarkButton targetId={post.id} saved={saved} loggedIn={loggedIn} />
            <ShareButton path={`/p/${post.slug}`} title={post.title} />
            <a href="#sources" className="btn btn-sm btn-ghost">
              + {t.post.addSource}
            </a>
            <a href="#other-side" className="btn btn-sm btn-ghost">
              ? {t.post.questionClaim}
            </a>
            {isLong && <FocusToggle />}
            {isAuthor && (
              <Link href={`/p/${post.slug}/edit`} className="btn btn-sm btn-ghost">
                <Pencil size={14} /> {t.common.edit}
              </Link>
            )}
            {isModerator(user) && !isAuthor && (
              <Link href={`/admin/moderate?type=post&id=${post.id}`} className="btn btn-sm btn-ghost">
                ⚑ {t.nav.admin}
              </Link>
            )}
            <div className="ml-auto">{!isAuthor && <ReportForm targetType="post" targetId={post.id} loggedIn={loggedIn} />}</div>
          </div>
        </div>

        <div className="mt-12 space-y-12">
          <SourcesSection post={post} sources={sources.filter((s) => s.stance !== "challenges")} t={t} loggedIn={loggedIn} />
          <OtherSide
            post={post}
            counterpoints={counterpoints}
            challenging={sources.filter((s) => s.stance === "challenges")}
            claims={claims}
            against={comments.filter((c) => c.status === "visible" && (c.stance === "against" || c.kind === "counterargument" || c.kind === "correction"))}
            t={t}
            locale={locale}
            loggedIn={loggedIn}
            isAuthor={isAuthor}
          />
          <CorrectionsSection post={post} corrections={corrections} versions={versions} t={t} locale={locale} isAuthor={isAuthor} />
          {related.length > 0 && (
            <section aria-labelledby="related" className="hide-in-focus">
              <SectionTitle id="related">{t.post.related}</SectionTitle>
              <ul className="mt-3 grid gap-px bg-line sm:grid-cols-2">
                {related.map((r) => (
                  <li key={r.id} className="bg-bg p-3">
                    <p className="kicker">{t.kind[r.kind]}</p>
                    <Link href={`/p/${r.slug}`} className="mt-1 block font-display font-bold leading-tight hover:underline">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <CommentsSection comments={commentViews} postId={post.id} loggedIn={loggedIn} locked={post.locked} isDebate={post.kind === "debate"} identities={identities} />
        </div>
      </article>
    </div>
  );
}

export type { Post };

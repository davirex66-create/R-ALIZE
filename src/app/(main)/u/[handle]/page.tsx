import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { startConversationAction, toggleFollowAction } from "@/app/actions/social";
import { SubmitButton } from "@/components/forms/Form";
import { EmptyState, PostCardView } from "@/components/post/PostCard";
import { ReportForm } from "@/components/post/PostForms";
import { DemoBadge } from "@/components/ui/Badges";
import { getCurrentUser } from "@/lib/auth/session";
import { isModerator } from "@/lib/auth/permissions";
import { db } from "@/lib/db/store";
import { listPosts } from "@/lib/domain/feed";
import { credibilityLevel, credibilityScore, isPublic } from "@/lib/domain/view";
import { fmtDate, relTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

type P = { params: Promise<{ handle: string }>; searchParams: Promise<{ tab?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const h = decodeURIComponent((await params).handle);
  const d = db();
  const u = h.startsWith("~") ? d.pseudonyms.find((p) => p.handle === h.slice(1)) : d.users.find((x) => x.handle === h && x.status !== "deleted");
  return u ? { title: `${u.displayName} (${h.startsWith("~") ? h : "@" + h})`, robots: { index: false } } : { title: "404" };
}

export default async function ProfilePage({ params, searchParams }: P) {
  const handle = decodeURIComponent((await params).handle);
  const { tab = "posts" } = await searchParams;
  const [t, locale, me] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const d = db();

  // Seudónimo: página pública desvinculada del perfil real.
  if (handle.startsWith("~")) {
    const ps = d.pseudonyms.find((p) => p.handle === handle.slice(1));
    if (!ps) notFound();
    const { items } = listPosts({ pseudonymId: ps.id }, 1, 30);
    return (
      <div className="mx-auto max-w-[780px]">
        <header className="border-b-[3px] border-fg px-4 pb-6 pt-8 sm:px-6">
          <p className="kicker">{t.profile.pseudonymNote}</p>
          <h1 className="mt-2 font-display text-4xl font-bold">{ps.displayName}</h1>
          <p className="font-mono text-sm text-fg-3">~{ps.handle}</p>
          {ps.bio && <p className="mt-3 max-w-xl font-serif text-lg text-fg-2">{ps.bio}</p>}
          <p className="meta mt-3">
            {t.common.joined} {fmtDate(ps.createdAt, locale)}
          </p>
        </header>
        {items.length ? items.map((p) => <PostCardView key={p.id} p={p} t={t} locale={locale} />) : <EmptyState>{t.common.empty}</EmptyState>}
      </div>
    );
  }

  const u = d.users.find((x) => x.handle === handle && x.status !== "deleted");
  if (!u) notFound();
  const isMe = me?.id === u.id;
  const score = credibilityScore(u.id);
  const level = credibilityLevel(score);
  const followers = d.follows.filter((f) => f.followeeId === u.id).length;
  const following = d.follows.filter((f) => f.followerId === u.id).length;
  const iFollow = !!me && d.follows.some((f) => f.followerId === me.id && f.followeeId === u.id);
  const breakdown = new Map<string, number>();
  for (const e of d.reputationEvents.filter((e) => e.userId === u.id)) breakdown.set(e.reason, (breakdown.get(e.reason) ?? 0) + e.delta);
  // Solo actividad firmada con el perfil: lo anónimo y seudónimo nunca se muestra aquí.
  const posts = listPosts({ authorId: u.id, profileOnly: true }, 1, 30).items;
  const comments = d.comments
    .filter((c) => c.authorId === u.id && c.identityMode === "profile" && c.status === "visible")
    .map((c) => ({ c, p: d.posts.find((p) => p.id === c.postId) }))
    .filter((x) => x.p && isPublic(x.p))
    .sort((a, b) => b.c.createdAt.localeCompare(a.c.createdAt))
    .slice(0, 30);
  const sourcesAdded = d.sources.filter((s) => s.addedBy === u.id).length;
  const corrections = d.corrections.filter((c) => c.authorId === u.id).length;
  const R: Record<string, string> = {
    source_added: locale === "es" ? "Fuentes aportadas" : "Sources added",
    quality_reaction: locale === "es" ? "Aportaciones valoradas" : "Valued contributions",
    correction_published: locale === "es" ? "Correcciones reconocidas" : "Corrections acknowledged",
    counterpoint_published: locale === "es" ? "Contrapuntos" : "Counterpoints",
    investigation_update: locale === "es" ? "Actualizaciones de investigación" : "Investigation updates",
    context_added: locale === "es" ? "Contexto aportado" : "Context added",
    claim_addressed: locale === "es" ? "Cuestionamientos respondidos" : "Questions addressed",
    sanction_upheld: locale === "es" ? "Sanciones confirmadas" : "Upheld sanctions",
    sanction_reversed: locale === "es" ? "Sanciones revertidas" : "Reversed sanctions",
  };
  const tabs = [
    ["posts", t.profile.posts, posts.length],
    ["comments", t.profile.comments, comments.length],
    ["activity", t.profile.activity, null],
  ] as const;

  return (
    <div className="mx-auto max-w-[780px]">
      <header className="border-b-[3px] border-fg px-4 pb-6 pt-8 sm:px-6">
        <div className="flex flex-wrap items-start gap-5">
          {u.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={u.avatarUrl} alt="" className="h-20 w-20 object-cover grayscale" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center bg-fg font-display text-4xl font-bold text-bg" aria-hidden="true">
              {u.displayName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-4xl font-bold leading-tight">{u.displayName}</h1>
            <p className="flex flex-wrap items-center gap-2 font-mono text-sm text-fg-3">
              @{u.handle}
              {t.profile.role[u.role] && <span className="tag">{t.profile.role[u.role]}</span>}
              {u.isDemo && <DemoBadge t={t} />}
              {u.status === "suspended" && <span className="tag tag-accent">suspended</span>}
            </p>
            {u.isDemo && <p className="mt-1 text-[0.75rem] text-fg-3">{t.profile.demoProfile}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {me && !isMe && (
              <>
                <form action={toggleFollowAction}>
                  <input type="hidden" name="handle" value={u.handle} />
                  <SubmitButton className={`btn btn-sm ${iFollow ? "" : "btn-primary"}`}>{iFollow ? t.common.unfollow : t.common.follow}</SubmitButton>
                </form>
                <form action={startConversationAction}>
                  <input type="hidden" name="handle" value={u.handle} />
                  <SubmitButton className="btn btn-sm">{t.profile.message}</SubmitButton>
                </form>
                <ReportForm targetType="user" targetId={u.id} loggedIn />
              </>
            )}
            {isMe && (
              <Link href="/settings" className="btn btn-sm">
                {t.nav.settings}
              </Link>
            )}
            {isModerator(me) && !isMe && (
              <Link href={`/admin/moderate?type=user&id=${u.id}`} className="btn btn-sm btn-ghost">
                ⚑
              </Link>
            )}
          </div>
        </div>
        {u.bio && <p className="mt-4 max-w-xl font-serif text-lg leading-relaxed text-fg-2">{u.bio}</p>}
        <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[0.8125rem]">
          <div>
            <dt className="sr-only">{t.common.followers}</dt>
            <dd>
              <b>{followers}</b> <span className="text-fg-3">{t.common.followers}</span>
            </dd>
          </div>
          <div>
            <dd>
              <b>{following}</b> <span className="text-fg-3">{t.common.following}</span>
            </dd>
          </div>
          <div>
            <dd className="text-fg-3">
              {t.common.joined} {fmtDate(u.createdAt, locale, { month: "long", year: "numeric" })}
            </dd>
          </div>
        </dl>
        {u.interests.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {u.interests.map((i) => (
              <li key={i}>
                <Link href={`/c/${i}`} className="tag hover:border-fg">
                  /{i}/
                </Link>
              </li>
            ))}
          </ul>
        )}
      </header>

      <section className="border-b border-line px-4 py-5 sm:px-6" aria-labelledby="cred">
        <div className="flex flex-wrap items-baseline gap-4">
          <h2 id="cred" className="font-display text-sm font-bold uppercase tracking-wide">
            Credibility
          </h2>
          <span className="font-mono text-3xl">{score}</span>
          <span className="flex gap-1" aria-label={`${level}/4`}>
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-2 w-6 ${i <= level ? "bg-fg" : "bg-line"}`} />
            ))}
          </span>
          <span className="text-sm text-fg-2">{t.credibility.levels[level]}</span>
          <Link href="/credibility" className="meta ml-auto underline">
            {t.footer.credibility} →
          </Link>
        </div>
        {breakdown.size > 0 && (
          <ul className="mt-3 grid gap-x-6 gap-y-1 text-[0.8125rem] sm:grid-cols-2">
            {[...breakdown.entries()].map(([k, v]) => (
              <li key={k} className="flex justify-between border-b border-dotted border-line py-0.5">
                <span className="text-fg-2">{R[k] ?? k}</span>
                <span className={`font-mono ${v < 0 ? "text-accent" : ""}`}>{v > 0 ? `+${v}` : v}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[0.75rem] text-fg-3">{t.credibility.disclaimer}</p>
      </section>

      <nav className="flex border-b border-line px-2 sm:px-4" aria-label={t.nav.profile}>
        {tabs.map(([k, label, n]) => (
          <Link key={k} href={`/u/${u.handle}?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`border-b-2 px-3 py-3 text-sm font-semibold ${tab === k ? "border-accent" : "border-transparent text-fg-2"}`}>
            {label} {n !== null && <span className="font-mono text-fg-3">{n}</span>}
          </Link>
        ))}
      </nav>

      {tab === "posts" && (posts.length ? posts.map((p) => <PostCardView key={p.id} p={p} t={t} locale={locale} />) : <EmptyState>{t.common.empty}</EmptyState>)}
      {tab === "comments" && (
        <ul className="divide-y divide-line">
          {comments.map(({ c, p }) => (
            <li key={c.id} className="px-4 py-4 sm:px-6">
              <p className="meta">
                {t.commentKind[c.kind]} · {relTime(c.createdAt, locale)} ·{" "}
                <Link href={`/p/${p!.slug}#c-${c.id}`} className="underline">
                  {p!.title}
                </Link>
              </p>
              <p className="mt-1 text-[0.9375rem]">{c.body}</p>
            </li>
          ))}
          {comments.length === 0 && <EmptyState>{t.common.empty}</EmptyState>}
        </ul>
      )}
      {tab === "activity" && (
        <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {[
            [posts.length, t.profile.posts],
            [comments.length, t.profile.comments],
            [sourcesAdded, t.common.sources],
            [corrections, t.post.corrections],
          ].map(([n, l]) => (
            <div key={String(l)} className="bg-bg p-5">
              <dd className="font-mono text-3xl">{n}</dd>
              <dt className="text-sm text-fg-2">{l}</dt>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

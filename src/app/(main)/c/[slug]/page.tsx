import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { toggleMembershipAction } from "@/app/actions/social";
import { SubmitButton } from "@/components/forms/Form";
import { EmptyState, Pagination, PostCardView } from "@/components/post/PostCard";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { POST_KINDS, type PostKind } from "@/lib/db/types";
import { listPosts } from "@/lib/domain/feed";
import { isPublic, toCard } from "@/lib/domain/view";
import { getDict, getLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = db().communities.find((x) => x.slug === slug);
  return c ? { title: `/${c.slug}/`, description: c.description.es } : { title: "404" };
}

export default async function CommunityPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string; kind?: string; q?: string; sort?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const [t, locale, user] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const d = db();
  const c = d.communities.find((x) => x.slug === slug && x.status === "active");
  if (!c) notFound();
  const page = Math.max(1, Number(sp.page) || 1);
  const kind = POST_KINDS.includes(sp.kind as PostKind) ? (sp.kind as PostKind) : undefined;
  const sort = sp.sort === "top" ? "top" : "new";
  const q = sp.q?.slice(0, 100);
  const { items, hasMore, total } = listPosts({ communityId: c.id, kind, q, sort }, page);
  const members = d.communityMembers.filter((m) => m.communityId === c.id);
  const mods = members.filter((m) => m.role === "moderator").map((m) => d.users.find((u) => u.id === m.userId)).filter((u) => u && u.status !== "deleted");
  const isMember = !!user && members.some((m) => m.userId === user.id);
  const featured = d.posts
    .filter((p) => p.communityId === c.id && isPublic(p) && (p.kind === "article" || p.kind === "investigation"))
    .sort((a, b) => d.reactions.filter((r) => r.targetId === b.id).length - d.reactions.filter((r) => r.targetId === a.id).length)
    .slice(0, 2)
    .map(toCard);
  const qs = (o: Record<string, string | undefined>) => `/c/${c.slug}?` + new URLSearchParams(Object.entries({ kind, q, sort, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="mx-auto max-w-[900px]">
      <header className="border-b-[3px] border-fg px-4 pb-5 pt-8 sm:px-6">
        <p className="kicker kicker-accent">{t.nav.communities}</p>
        <h1 className="mt-1 font-mono text-[clamp(2rem,6vw,3.5rem)] font-medium leading-none tracking-tight">/{c.slug}/</h1>
        <p className="mt-3 max-w-2xl font-serif text-lg text-fg-2">{c.description[locale]}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="meta">
            {members.length} {t.common.members} · {total} {t.profile.posts.toLowerCase()}
          </span>
          {user && (
            <form action={toggleMembershipAction}>
              <input type="hidden" name="slug" value={c.slug} />
              <SubmitButton className={`btn btn-sm ${isMember ? "" : "btn-primary"}`}>{isMember ? t.common.leave : t.common.join}</SubmitButton>
            </form>
          )}
          <Link href={user ? `/publish?kind=quick` : "/login"} className="btn btn-sm">
            {t.nav.publish}
          </Link>
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[1fr_260px]">
        <div className="min-w-0 lg:border-r lg:border-line">
          <form action={`/c/${c.slug}`} className="flex flex-wrap gap-2 border-b border-line px-4 py-3 sm:px-6" role="search">
            <label htmlFor="cq" className="sr-only">
              {t.community.searchIn}
            </label>
            <input id="cq" name="q" defaultValue={q} className="input !min-h-8 flex-1 !py-1 text-sm" placeholder={t.community.searchIn} />
            <select name="kind" defaultValue={kind ?? ""} className="input !min-h-8 !w-auto !py-1 text-sm" aria-label={t.search.type}>
              <option value="">{t.common.all}</option>
              {POST_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t.kind[k]}
                </option>
              ))}
            </select>
            <select name="sort" defaultValue={sort} className="input !min-h-8 !w-auto !py-1 text-sm" aria-label={t.search.sort}>
              <option value="new">{t.search.newest}</option>
              <option value="top">{t.reaction.well_argued}</option>
            </select>
            <button className="btn btn-sm">{t.common.filter}</button>
          </form>
          {featured.length > 0 && page === 1 && !q && !kind && (
            <section className="border-b border-line px-4 py-4 sm:px-6">
              <h2 className="kicker kicker-accent">{t.community.featured}</h2>
              <ul className="mt-2 space-y-2">
                {featured.map((p) => (
                  <li key={p.id}>
                    <Link href={`/p/${p.slug}`} className="font-display text-lg font-bold leading-tight hover:underline">
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {items.length === 0 ? <EmptyState>{t.common.empty}</EmptyState> : items.map((p) => <PostCardView key={p.id} p={p} t={t} locale={locale} />)}
          <Pagination page={page} hasMore={hasMore} base={qs({})} t={t} />
        </div>
        <aside className="space-y-6 px-4 py-6 sm:px-6 lg:px-5">
          <section>
            <h2 className="section-title">{t.community.rules}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-[0.875rem] text-fg-2">
              {c.rules.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ol>
          </section>
          <section>
            <h2 className="section-title">{t.community.moderators}</h2>
            <ul className="mt-3 space-y-1 text-[0.875rem]">
              {mods.map((m) => (
                <li key={m!.id}>
                  <Link href={`/u/${m!.handle}`} className="hover:underline">
                    @{m!.handle}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/transparency" className="meta mt-2 inline-block underline">
              {t.footer.transparency} →
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

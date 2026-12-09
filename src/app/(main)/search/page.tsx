import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PostCardView } from "@/components/post/PostCard";
import { SearchBox } from "@/components/ui/SearchBox";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { POST_KINDS } from "@/lib/db/types";
import { search, suggestions, type SearchParams, type SearchType } from "@/lib/domain/search";
import type { SourceStatus } from "@/lib/domain/view";
import { fmtDate } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";
import { limit } from "@/lib/security/rate-limit";
import { RecordSearch } from "./RecordSearch";

export const metadata: Metadata = { title: "Buscar", robots: { index: false } };

type SP = Promise<Record<string, string | undefined>>;

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [t, locale, user] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const q = (sp.q ?? "").slice(0, 200);
  const types: SearchType[] = ["all", ...POST_KINDS, "users", "communities", "tags", "comments", "sources"];
  const params: SearchParams = {
    q,
    type: types.includes(sp.type as SearchType) ? (sp.type as SearchType) : "all",
    date: (["any", "day", "week", "month", "year"].includes(sp.date ?? "") ? sp.date : "any") as SearchParams["date"],
    community: sp.community || undefined,
    author: sp.author || undefined,
    lang: sp.lang === "es" || sp.lang === "en" ? sp.lang : undefined,
    sourceStatus: (["sourced", "partial", "none", "contested", "notRequired"].includes(sp.sourceStatus ?? "") ? sp.sourceStatus : undefined) as SourceStatus | undefined,
    sort: sp.sort === "newest" ? "newest" : "relevance",
  };
  const allowed = !q || (await limit("search", user?.id));
  const r = q && allowed ? search(params) : null;
  const settings = user ? db().settings.find((s) => s.userId === user.id) : undefined;
  const sugg = suggestions();
  const communities = db().communities.filter((c) => c.status === "active");
  const G = t.search.groups;

  const select = (name: string, label: string, value: string | undefined, options: [string, string][]) => (
    <label className="block">
      <span className="field-label">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="input !min-h-9 !py-1 text-sm">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="mx-auto max-w-[900px]">
      <RecordSearch q={q} />
      <header className="border-b-[3px] border-fg px-4 pb-5 pt-8 sm:px-6">
        <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-bold uppercase leading-none tracking-tight">{t.search.title}</h1>
        <div className="mt-4">
          <SearchBox placeholder={t.home.searchPlaceholder} defaultValue={q} label={t.nav.search} autoFocus={!q} />
        </div>
        <details className="mt-3" open={Object.keys(sp).some((k) => k !== "q" && sp[k])}>
          <summary className="cursor-pointer font-mono text-[0.75rem] text-fg-2">{t.common.filter} ▾</summary>
          <form action="/search" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <input type="hidden" name="q" value={q} />
            {select("type", t.search.type, params.type, types.map((k) => [k, k === "all" ? t.common.all : k in t.kind ? t.kind[k as keyof typeof t.kind] : G[k as keyof typeof G]]))}
            {select("date", t.search.date, params.date, [["any", t.search.any], ["day", t.search.day], ["week", t.search.week], ["month", t.search.month], ["year", t.search.year]])}
            {select("community", t.composer.community, params.community, [["", t.common.all], ...communities.map((c) => [c.slug, `/${c.slug}/`] as [string, string])])}
            {select("sourceStatus", t.search.sourceStatus, params.sourceStatus, [["", t.common.all], ...(["sourced", "partial", "contested", "none", "notRequired"] as const).map((s) => [s, t.sourceStatus[s]] as [string, string])])}
            {select("lang", t.search.language, params.lang, [["", t.common.all], ["es", "Español"], ["en", "English"]])}
            {select("sort", t.search.sort, params.sort, [["relevance", t.search.relevance], ["newest", t.search.newest]])}
            <label className="block">
              <span className="field-label">{t.search.author}</span>
              <input name="author" defaultValue={params.author} className="input !min-h-9 !py-1 font-mono text-sm" placeholder="@" />
            </label>
            <div className="flex items-end">
              <button className="btn btn-sm w-full">{t.common.apply}</button>
            </div>
          </form>
        </details>
      </header>

      {!q && (
        <div className="space-y-8 px-4 py-8 sm:px-6">
          {settings?.keepSearchHistory && settings.recentSearches.length > 0 && (
            <section>
              <h2 className="section-title">{t.search.recent}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {settings.recentSearches.map((s) => (
                  <li key={s}>
                    <Link href={`/search?q=${encodeURIComponent(s)}`} className="tag !text-sm hover:border-fg">
                      {s}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="section-title">{t.search.suggestions}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {sugg.map((s) => (
                <li key={s}>
                  <Link href={`/search?q=${encodeURIComponent(s)}`} className="tag !text-sm hover:border-fg">
                    #{s}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {q && !allowed && <p className="px-6 py-8 text-accent">{t.common.rateLimited}</p>}

      {r && (
        <div>
          <p className="border-b border-line px-4 py-2 font-mono text-[0.75rem] text-fg-2 sm:px-6" aria-live="polite">
            {r.total} {t.search.results} · “{q}”
          </p>
          {r.total === 0 && <EmptyState>{t.search.noResults}</EmptyState>}
          {r.communities.length > 0 && (
            <section className="border-b border-line px-4 py-5 sm:px-6">
              <h2 className="kicker">{G.communities}</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {r.communities.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/c/${c.slug}`} className="tag !text-sm hover:border-fg">
                      /{c.slug}/ <span className="text-fg-3">{c.description[locale]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.users.length > 0 && (
            <section className="border-b border-line px-4 py-5 sm:px-6">
              <h2 className="kicker">{G.users}</h2>
              <ul className="mt-2 space-y-2">
                {r.users.map((u) => (
                  <li key={u.handle}>
                    <Link href={u.href} className="font-semibold hover:underline">
                      {u.displayName}
                    </Link>{" "}
                    <span className="meta">{u.handle.startsWith("~") ? u.handle : `@${u.handle}`}</span>
                    <p className="text-[0.8125rem] text-fg-2">{u.bio}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.tags.length > 0 && (
            <section className="border-b border-line px-4 py-5 sm:px-6">
              <h2 className="kicker">{G.tags}</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {r.tags.map((x) => (
                  <li key={x.tag}>
                    <Link href={`/search?q=${encodeURIComponent(x.tag)}`} className="tag hover:border-fg">
                      #{x.tag} <span className="text-fg-3">{x.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.posts.length > 0 && (
            <section>
              <h2 className="kicker px-4 pt-5 sm:px-6">{G.posts}</h2>
              {r.posts.map((p) => (
                <PostCardView key={p.id} p={p} t={t} locale={locale} showSensitive={settings?.showSensitive} />
              ))}
            </section>
          )}
          {r.sources.length > 0 && (
            <section className="border-b border-line px-4 py-5 sm:px-6">
              <h2 className="kicker">{G.sources}</h2>
              <ul className="mt-2 divide-y divide-line">
                {r.sources.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <p className="font-semibold">{s.title}</p>
                    <p className="meta">
                      {[s.author, s.date, t.sourceType[s.type]].filter(Boolean).join(" · ")}
                    </p>
                    <Link href={`/p/${s.post.slug}#sources`} className="text-[0.8125rem] text-fg-2 hover:underline">
                      ↳ {s.post.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.comments.length > 0 && (
            <section className="px-4 py-5 sm:px-6">
              <h2 className="kicker">{G.comments}</h2>
              <ul className="mt-2 divide-y divide-line">
                {r.comments.map((c) => (
                  <li key={c.id} className="py-2.5 text-[0.9375rem]">
                    <p>“{c.body}”</p>
                    <p className="meta mt-0.5">
                      {c.author.mode === "anonymous" ? `Anonymous #${c.author.tag}` : c.author.name} · {fmtDate(c.createdAt, locale)} ·{" "}
                      <Link href={`/p/${c.post.slug}#c-${c.id}`} className="underline">
                        {c.post.title}
                      </Link>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

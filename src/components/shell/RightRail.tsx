import Link from "next/link";
import { rightRail } from "@/lib/domain/feed";
import type { Dict } from "@/lib/i18n/es";
import { relTime } from "@/lib/format";
import { DemoBadge } from "../ui/Badges";

function Block({ title, children, href }: { title: string; children: React.ReactNode; href?: string }) {
  return (
    <section className="py-4">
      <h2 className="section-title mb-3 flex items-baseline justify-between">
        <span>{title}</span>
        {href && (
          <Link href={href} className="font-mono text-[0.625rem] font-normal text-fg-3 hover:text-fg" aria-label={`${title} →`}>
            →
          </Link>
        )}
      </h2>
      {children}
    </section>
  );
}

const VERIF_CLASS = { confirmed: "text-ok", developing: "text-warn", unverified: "text-accent" } as const;

export function RightRail({ t, locale }: { t: Dict; locale: "es" | "en" }) {
  const r = rightRail();
  return (
    <div className="divide-y divide-line">
      <Block title={t.right.dailyQuestion}>
        <p className="font-serif text-[1.0625rem] leading-snug">{r.dailyQuestion[locale]}</p>
        <Link href={`/publish?kind=quick&tags=daily-question`} className="btn btn-sm mt-3">
          {t.right.answer}
        </Link>
        <Link href="/search?q=daily-question&type=all" className="ml-2 font-mono text-[0.6875rem] text-fg-3 hover:text-fg">
          →
        </Link>
      </Block>

      <Block title={t.right.worldNow} href="/now">
        <ul className="space-y-3">
          {r.events.map((e) => (
            <li key={e.slug}>
              <Link href={`/now/${e.slug}`} className="group block">
                <span className={`font-mono text-[0.625rem] uppercase tracking-wider ${VERIF_CLASS[e.status]}`}>● {t.now.verification[e.status]}</span>
                <span className="block text-[0.875rem] font-semibold leading-snug group-hover:underline">{e.title}</span>
                <span className="meta">
                  {relTime(e.lastAt, locale)} {e.isDemo && <DemoBadge t={t} />}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t.right.trending} href="/trending">
        <ol className="flex flex-wrap gap-1.5">
          {r.trendingTags.map((x, i) => (
            <li key={x.tag}>
              <Link href={`/search?q=${encodeURIComponent(x.tag)}&type=all`} className="tag hover:border-fg hover:text-fg">
                <span className="text-fg-3">{String(i + 1).padStart(2, "0")}</span> #{x.tag}
              </Link>
            </li>
          ))}
        </ol>
      </Block>

      <Block title={t.right.mostDebated} href="/?tab=most_debated">
        <ul className="space-y-2.5">
          {r.mostDebated.map((p) => (
            <li key={p.id}>
              <Link href={`/p/${p.slug}`} className="block text-[0.875rem] leading-snug hover:underline">
                {p.title}
              </Link>
              <span className="meta">
                {p.counts.comments} {t.common.comments} · /{p.community.slug}/
              </span>
            </li>
          ))}
        </ul>
      </Block>

      {r.needsSources.length > 0 && (
        <Block title={t.right.needsSources}>
          <ul className="space-y-2.5">
            {r.needsSources.map((p) => (
              <li key={p.id} className="border-l-2 border-accent pl-2">
                <Link href={`/p/${p.slug}#other-side`} className="block text-[0.8125rem] leading-snug hover:underline">
                  {p.title}
                </Link>
                <span className="meta">{t.sourceStatus[p.sourceStatus]}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}

      <Block title={t.right.activeInvestigations} href="/investigations">
        <ul className="space-y-2.5">
          {r.investigations.map((p) => (
            <li key={p.id}>
              <Link href={`/p/${p.slug}`} className="block text-[0.875rem] font-semibold leading-snug hover:underline">
                {p.title}
              </Link>
              <span className="meta">
                {p.counts.sources} {t.common.sources} · {relTime(p.updatedAt, locale)}
              </span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t.right.reading}>
        <ul className="space-y-2.5">
          {r.reading.map((p) => (
            <li key={p.id}>
              <Link href={`/p/${p.slug}`} className="block font-serif text-[0.9375rem] leading-snug hover:underline">
                {p.title}
              </Link>
              <span className="meta">
                {p.readingMinutes} {t.common.minRead}
              </span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t.right.communities} href="/c">
        <ul className="space-y-1.5">
          {r.communities.map((c) => (
            <li key={c.slug} className="flex items-baseline justify-between gap-2">
              <Link href={`/c/${c.slug}`} className="font-mono text-[0.8125rem] hover:text-accent">
                /{c.slug}/
              </Link>
              <span className="truncate text-[0.75rem] text-fg-3">{c.description[locale]}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t.right.stats}>
        <dl className="grid grid-cols-2 gap-px bg-line">
          {[
            [r.stats.postsToday, t.right.postsToday],
            [r.stats.commentsToday, t.right.commentsToday],
            [r.stats.sourcesWeek, t.right.sourcesWeek],
            [r.stats.corrections, t.right.correctionsTotal],
          ].map(([n, label]) => (
            <div key={String(label)} className="bg-bg p-2.5">
              <dt className="sr-only">{label}</dt>
              <dd className="font-mono text-xl font-medium">{n}</dd>
              <dd className="text-[0.6875rem] leading-tight text-fg-3">{label}</dd>
            </div>
          ))}
        </dl>
      </Block>

      <footer className="py-4 text-[0.6875rem] leading-relaxed text-fg-3">
        <nav className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Footer">
          <Link href="/manifesto" className="hover:text-fg">{t.nav.manifesto}</Link>
          <Link href="/rules" className="hover:text-fg">{t.footer.rules}</Link>
          <Link href="/transparency" className="hover:text-fg">{t.footer.transparency}</Link>
          <Link href="/credibility" className="hover:text-fg">{t.footer.credibility}</Link>
          <Link href="/algorithm" className="hover:text-fg">{t.footer.algorithm}</Link>
          <Link href="/privacy" className="hover:text-fg">{t.footer.privacy}</Link>
          <Link href="/support" className="hover:text-fg">{t.footer.support}</Link>
          <Link href="/archive" className="hover:text-fg">{t.nav.archive}</Link>
        </nav>
        <p className="mt-2 font-mono uppercase tracking-widest">Question everything.</p>
      </footer>
    </div>
  );
}

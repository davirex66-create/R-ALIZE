import Link from "next/link";
import { MessageSquare, Scale } from "lucide-react";
import type { PostCard as Card } from "@/lib/domain/view";
import type { WhyCode } from "@/lib/domain/feed";
import type { Dict } from "@/lib/i18n/es";
import { fmtDate, relTime } from "@/lib/format";
import { AuthorName, Avatar } from "../ui/Author";
import { DemoBadge, NatureBadge, SourceStatusBadge } from "../ui/Badges";
import { SensitiveGate } from "./PostActions";
import { db } from "@/lib/db/store";

function Kicker({ p, t }: { p: Card; t: Dict }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="kicker kicker-accent">{t.kind[p.kind]}</span>
      <Link href={`/c/${p.community.slug}`} className="font-mono text-[0.6875rem] text-fg-2 hover:text-fg">
        /{p.community.slug}/
      </Link>
      <NatureBadge nature={p.nature} t={t} />
      {p.isDemo && <DemoBadge t={t} />}
    </div>
  );
}

function Why({ why, t }: { why?: WhyCode[]; t: Dict }) {
  if (!why?.length) return null;
  return (
    <details className="group relative">
      <summary className="cursor-pointer list-none font-mono text-[0.6875rem] text-fg-3 hover:text-fg [&::-webkit-details-marker]:hidden">{t.home.whyThis}</summary>
      <ul className="mt-2 space-y-1 border-l border-line pl-3 text-[0.75rem] text-fg-2">
        {why.map((w) => (
          <li key={w}>— {t.home.why[w]}</li>
        ))}
      </ul>
    </details>
  );
}

/** Portada: imagen editorial o bloque tipográfico generado. */
export function Cover({ src, alt, className = "", priority = false }: { src?: string; alt: string; className?: string; priority?: boolean }) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={`w-full object-cover ${className}`} loading={priority ? "eager" : "lazy"} decoding="async" />
  );
}

export function BigPicture({ p, t, locale }: { p: Card; t: Dict; locale: "es" | "en" }) {
  return (
    <article className="border-b border-line pb-8" aria-labelledby={`bp-${p.id}`}>
      <p className="mb-4 flex items-center gap-3">
        <span className="bg-accent-strong px-2 py-0.5 font-display text-[0.75rem] font-bold uppercase tracking-[0.12em] text-white">{t.home.bigPicture}</span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </p>
      <Link href={`/p/${p.slug}`} className="block" tabIndex={-1} aria-hidden="true">
        <Cover src={p.coverUrl} alt="" className="aspect-[16/8] border border-line" priority />
      </Link>
      <div className="mt-5">
        <Kicker p={p} t={t} />
        <Link href={`/p/${p.slug}`} className="group block">
          <h2 id={`bp-${p.id}`} className="mt-3 font-display text-[clamp(1.9rem,4.2vw,3.25rem)] font-bold leading-[1.02] tracking-[-0.025em] group-hover:underline group-hover:decoration-accent group-hover:decoration-2 group-hover:underline-offset-[6px]">
            {p.title}
          </h2>
          {p.subtitle && <p className="mt-4 max-w-2xl font-serif text-[1.1875rem] leading-relaxed text-fg-2">{p.subtitle}</p>}
        </Link>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
        <span className="flex items-center gap-2">
          <Avatar author={p.author} size={24} />
          <AuthorName author={p.author} t={t} />
        </span>
        <time dateTime={p.publishAt} className="meta">
          {fmtDate(p.publishAt, locale)}
        </time>
        <span className="meta">
          {p.readingMinutes} {t.common.minRead}
        </span>
        <SourceStatusBadge status={p.sourceStatus} count={p.counts.sources} t={t} />
        <span className="meta">
          {p.counts.comments} {t.common.debates}
        </span>
      </div>
    </article>
  );
}

export function PostCardView({ p, t, locale, showSensitive = false }: { p: Card; t: Dict; locale: "es" | "en"; showSensitive?: boolean }) {
  const isQuick = p.kind === "quick" || p.kind === "testimony";
  const body = isQuick ? db().posts.find((x) => x.id === p.id)?.body ?? "" : "";
  const content = (
    <>
      {isQuick ? (
        <>
          {p.kind === "testimony" && (
            <h3 className="mt-2 font-display text-[1.25rem] font-bold leading-tight">
              <Link href={`/p/${p.slug}`} className="hover:underline">
                {p.title}
              </Link>
            </h3>
          )}
          <div className="prose-r prose-compact no-dropcap mt-2 line-clamp-6 !text-[1rem] !leading-relaxed" dangerouslySetInnerHTML={{ __html: body }} />
          <Link href={`/p/${p.slug}`} className="mt-1 inline-block font-mono text-[0.6875rem] text-fg-3 hover:text-fg">
            {t.common.readMore} →
          </Link>
        </>
      ) : (
        <div className="mt-2 flex gap-5">
          <div className="min-w-0 flex-1">
            <h3 className={`font-display font-bold leading-[1.1] tracking-[-0.015em] ${p.kind === "article" || p.kind === "investigation" ? "text-[1.5rem]" : "text-[1.25rem]"}`}>
              <Link href={`/p/${p.slug}`} className="hover:underline hover:decoration-accent hover:underline-offset-4">
                {p.title}
              </Link>
            </h3>
            <p className="mt-2 line-clamp-3 font-serif text-[1rem] leading-relaxed text-fg-2">{p.excerpt}</p>
          </div>
          {p.coverUrl && (
            <Link href={`/p/${p.slug}`} className="hidden w-36 shrink-0 sm:block" tabIndex={-1} aria-hidden="true">
              <Cover src={p.coverUrl} alt="" className="aspect-[4/3] border border-line" />
            </Link>
          )}
        </div>
      )}
    </>
  );
  return (
    <article className="border-b border-line px-4 py-5 sm:px-6" aria-labelledby={`t-${p.id}`}>
      <span id={`t-${p.id}`} className="sr-only">
        {p.title}
      </span>
      <Kicker p={p} t={t} />
      {p.counterpointOf && (
        <p className="mt-2 flex items-center gap-1.5 text-[0.8125rem] text-fg-2">
          <Scale size={13} aria-hidden="true" /> {t.post.counterpointTo}{" "}
          <Link href={`/p/${p.counterpointOf.slug}`} className="underline decoration-line-strong underline-offset-2 hover:decoration-fg">
            {p.counterpointOf.title}
          </Link>
        </p>
      )}
      {p.event && (
        <p className="mt-2 font-mono text-[0.6875rem] text-fg-2">
          WORLD NOW →{" "}
          <Link href={`/now/${p.event.slug}`} className="underline">
            {p.event.title}
          </Link>
        </p>
      )}
      {p.sensitive ? (
        <div className="mt-3">
          <SensitiveGate reason={p.sensitive} bypass={showSensitive}>
            {content}
          </SensitiveGate>
        </div>
      ) : (
        content
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="flex items-center gap-2">
          <Avatar author={p.author} size={20} />
          <AuthorName author={p.author} t={t} />
        </span>
        <time dateTime={p.publishAt} className="meta" title={p.publishAt}>
          {relTime(p.publishAt, locale)}
        </time>
        {!isQuick && p.readingMinutes > 1 && (
          <span className="meta">
            {p.readingMinutes} {t.common.minRead}
          </span>
        )}
        <SourceStatusBadge status={p.sourceStatus} count={p.counts.sources} t={t} />
        <Link href={`/p/${p.slug}#comments`} className="meta inline-flex items-center gap-1 hover:text-fg">
          <MessageSquare size={12} aria-hidden="true" /> {p.counts.comments}
          <span className="sr-only">{t.common.comments}</span>
        </Link>
        {p.counts.counterpoints > 0 && (
          <Link href={`/p/${p.slug}#other-side`} className="meta inline-flex items-center gap-1 hover:text-fg">
            <Scale size={12} aria-hidden="true" /> {p.counts.counterpoints}
          </Link>
        )}
        {p.hasContextNote && <span className="tag !text-[0.625rem]">{t.post.contextNote}</span>}
        <div className="ml-auto">
          <Why why={p.why} t={t} />
        </div>
      </div>
    </article>
  );
}

export function Pagination({ page, hasMore, base, t }: { page: number; hasMore: boolean; base: string; t: Dict }) {
  const sep = base.includes("?") ? "&" : "?";
  if (page <= 1 && !hasMore) return null;
  return (
    <nav className="flex items-center justify-between px-4 py-6 sm:px-6" aria-label={t.common.page}>
      {page > 1 ? (
        <Link className="btn btn-sm" href={`${base}${sep}page=${page - 1}`} rel="prev">
          ← {t.common.prev}
        </Link>
      ) : (
        <span />
      )}
      <span className="meta">
        {t.common.page} {page}
      </span>
      {hasMore ? (
        <Link className="btn btn-sm" href={`${base}${sep}page=${page + 1}`} rel="next">
          {t.common.next} →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="px-6 py-16 text-center font-serif text-lg text-fg-2">{children}</div>;
}

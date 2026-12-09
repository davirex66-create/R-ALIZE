import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostCardView } from "@/components/post/PostCard";
import { DemoBadge } from "@/components/ui/Badges";
import { db } from "@/lib/db/store";
import { isPublic, toCard } from "@/lib/domain/view";
import { fmtDateTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = db().events.find((x) => x.slug === slug);
  return e ? { title: e.title, description: e.summary, robots: e.isDemo ? { index: false } : undefined } : { title: "404" };
}

const VCLS = { confirmed: "bg-ok", developing: "bg-warn", unverified: "bg-accent" } as const;
const VTXT = { confirmed: "text-ok", developing: "text-warn", unverified: "text-accent" } as const;

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const d = db();
  const e = d.events.find((x) => x.slug === slug);
  if (!e) notFound();
  const posts = d.posts.filter((p) => p.eventId === e.id && isPublic(p)).map(toCard);
  const timeline = [...e.updates].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="mx-auto max-w-[860px]">
      <header className="border-b-[3px] border-fg px-4 pb-6 pt-8 sm:px-6">
        <p className="flex flex-wrap items-center gap-2">
          <Link href="/now" className="kicker kicker-accent hover:underline">
            World Now
          </Link>
          <span className="meta">
            {e.region} · {e.category}
          </span>
          {e.isDemo && <DemoBadge t={t} />}
        </p>
        <h1 className="mt-3 font-display text-[clamp(2rem,5vw,3rem)] font-bold leading-[1.02] tracking-tight">{e.title}</h1>
        <p className="mt-3 font-serif text-lg text-fg-2">{e.summary}</p>
        <p className={`mt-4 font-mono text-[0.75rem] uppercase ${VTXT[e.status]}`}>● {t.now.verification[e.status]}</p>
        {e.isDemo && <p className="mt-3 border-l-2 border-warn pl-3 text-[0.8125rem] text-fg-2">{t.now.demoNotice}</p>}
      </header>
      <section className="px-4 py-8 sm:px-6" aria-labelledby="tl">
        <h2 id="tl" className="section-title">
          {t.now.timeline}
        </h2>
        <ol className="mt-5 space-y-6 border-l-2 border-fg pl-6">
          {timeline.map((u) => (
            <li key={u.id} className="relative">
              <span className={`absolute -left-[1.95rem] top-1.5 h-3 w-3 ${VCLS[u.verification]}`} aria-hidden="true" />
              <p className="flex flex-wrap gap-x-3 font-mono text-[0.75rem]">
                <time dateTime={u.at} className="text-fg-2">
                  {fmtDateTime(u.at, locale)}
                </time>
                <span className={`uppercase ${VTXT[u.verification]}`}>{t.now.verification[u.verification]}</span>
              </p>
              <p className="mt-1 text-[1rem] leading-relaxed">{u.text}</p>
              <p className="meta mt-0.5">↳ {u.sourceLabel}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="border-t border-line" aria-labelledby="rel">
        <h2 id="rel" className="section-title mx-4 mt-6 sm:mx-6">
          {t.now.related} ({posts.length})
        </h2>
        <div className="mt-2">
          {posts.map((p) => (
            <PostCardView key={p.id} p={p} t={t} locale={locale} />
          ))}
          {posts.length === 0 && <p className="px-6 py-8 text-fg-2">{t.common.empty}</p>}
        </div>
        <div className="px-4 pb-8 sm:px-6">
          <Link href="/publish?kind=quick" className="btn btn-sm">
            + {t.nav.publish}
          </Link>
        </div>
      </section>
    </div>
  );
}

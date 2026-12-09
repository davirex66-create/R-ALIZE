import Link from "next/link";
import { EmptyState, PostCardView } from "@/components/post/PostCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { getFeed, rightRail } from "@/lib/domain/feed";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "Tendencias" };
export default async function TrendingPage() {
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const r = rightRail();
  const feed = getFeed("trending", null, 1);
  return (
    <div className="mx-auto max-w-[780px]">
      <PageHeader
        kicker={t.right.trending}
        title={t.nav.trending}
        intro={locale === "es" ? "Lo que más se discute en las últimas 72 horas, ponderado por la calidad de las aportaciones, no por la indignación. Truth is not a popularity contest." : "What is most discussed in the last 72 hours, weighted by the quality of contributions, not outrage. Truth is not a popularity contest."}
      />
      <section className="border-b border-line px-4 py-5 sm:px-6">
        <ol className="grid gap-px bg-line sm:grid-cols-2">
          {r.trendingTags.map((x, i) => (
            <li key={x.tag} className="bg-bg">
              <Link href={`/search?q=${encodeURIComponent(x.tag)}`} className="flex items-baseline gap-3 p-3 hover:bg-bg-2">
                <span className="font-mono text-2xl text-fg-3">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-display text-lg font-bold">#{x.tag}</span>
                <span className="meta ml-auto">{x.weight}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      {feed.items.length === 0 ? <EmptyState>{t.common.empty}</EmptyState> : feed.items.map((p) => <PostCardView key={p.id} p={p} t={t} locale={locale} />)}
    </div>
  );
}

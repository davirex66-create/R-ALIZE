import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { BigPicture, EmptyState, Pagination, PostCardView } from "@/components/post/PostCard";
import { SearchBox } from "@/components/ui/SearchBox";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { FEED_TABS, getFeed, type FeedTab } from "@/lib/domain/feed";
import { isPublic, toCard } from "@/lib/domain/view";
import { fmtDate } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const [t, locale, user] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const tab: FeedTab = FEED_TABS.includes(sp.tab as FeedTab) ? (sp.tab as FeedTab) : "for_you";
  const page = Math.max(1, Number(sp.page) || 1);
  const d = db();
  const settings = user ? d.settings.find((s) => s.userId === user.id) : undefined;
  const big = d.site.bigPictureId ? d.posts.find((p) => p.id === d.site.bigPictureId) : undefined;
  const bigCard = big && isPublic(big) ? toCard(big) : undefined;
  const feed = getFeed(tab, user, page);
  const items = bigCard && tab === "for_you" && page === 1 ? feed.items.filter((i) => i.id !== bigCard.id) : feed.items;

  return (
    <div className="mx-auto max-w-[780px]">
      {sp.deleted && (
        <p role="status" className="border-b border-line bg-bg-2 px-6 py-3 text-sm">
          ✓ {locale === "es" ? "Tu cuenta y tus datos personales han sido eliminados." : "Your account and personal data have been deleted."}
        </p>
      )}
      {/* Cabecera de periódico */}
      <header className="border-b-[3px] border-fg px-4 pb-4 pt-6 text-center sm:px-6">
        <div className="flex items-center justify-between border-b border-line pb-2 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-fg-2">
          <time dateTime={new Date().toISOString().slice(0, 10)}>{fmtDate(new Date().toISOString(), locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>
          <span className="hidden sm:inline">Independent · Collective · Critical</span>
        </div>
        <h1 className="mt-4">
          <Logo size="xl" />
        </h1>
        <p className="mt-2 font-display text-[0.8125rem] font-bold uppercase tracking-[0.5em] text-fg">{t.brand.slogan}</p>
        <div className="mx-auto mt-5 max-w-xl text-left">
          <SearchBox placeholder={t.home.searchPlaceholder} label={t.nav.search} />
        </div>
      </header>

      {bigCard && tab === "for_you" && page === 1 && (
        <div className="px-4 pt-6 sm:px-6">
          <BigPicture p={bigCard} t={t} locale={locale} />
        </div>
      )}

      {/* Pestañas */}
      <nav aria-label="Feed" className="sticky top-0 z-30 border-b border-line bg-bg">
        <ul className="no-scrollbar flex overflow-x-auto px-2 sm:px-4">
          {FEED_TABS.map((k) => (
            <li key={k}>
              <Link
                href={k === "for_you" ? "/" : `/?tab=${k}`}
                aria-current={tab === k ? "page" : undefined}
                className={`block whitespace-nowrap border-b-2 px-3 py-3 text-[0.8125rem] font-semibold ${tab === k ? "border-accent text-fg" : "border-transparent text-fg-2 hover:text-fg"}`}
              >
                {t.home.tabs[k]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "for_you" && (settings?.feedOrder === "chronological" || (user && !settings?.personalization) || !user) && (
        <p className="border-b border-line px-4 py-2 font-mono text-[0.6875rem] text-fg-3 sm:px-6">
          {settings?.feedOrder === "chronological" ? t.home.chronoNotice : t.home.personalOff}{" "}
          <Link href={user ? "/settings?tab=feed" : "/algorithm"} className="underline">
            →
          </Link>
        </p>
      )}

      {items.length === 0 ? (
        <EmptyState>{tab === "following" ? (user ? t.home.followingEmpty : t.common.loginRequired) : t.common.empty}</EmptyState>
      ) : (
        <div>
          {items.map((p) => (
            <PostCardView key={p.id} p={p} t={t} locale={locale} showSensitive={settings?.showSensitive} />
          ))}
        </div>
      )}
      <Pagination page={page} hasMore={feed.hasMore} base={tab === "for_you" ? "/" : `/?tab=${tab}`} t={t} />
    </div>
  );
}

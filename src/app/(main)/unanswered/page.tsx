import Link from "next/link";
import { EmptyState, Pagination, PostCardView } from "@/components/post/PostCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { getFeed } from "@/lib/domain/feed";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "Unanswered" };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [t, locale, user] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const feed = getFeed("unanswered", user, page);
  return (
    <div className="mx-auto max-w-[780px]">
      <PageHeader kicker="/unanswered/" title="Unanswered" intro={t.kindHelp.question}>
        <Link href="/publish?kind=question" className="btn btn-sm btn-primary">
          + {t.kind.question}
        </Link>
      </PageHeader>
      {feed.items.length === 0 ? <EmptyState>{t.common.empty}</EmptyState> : feed.items.map((p) => <PostCardView key={p.id} p={p} t={t} locale={locale} />)}
      <Pagination page={page} hasMore={feed.hasMore} base="/unanswered" t={t} />
    </div>
  );
}

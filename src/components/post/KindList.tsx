import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import type { PostKind } from "@/lib/db/types";
import { listPosts } from "@/lib/domain/feed";
import { getDict, getLocale } from "@/lib/i18n";
import { PageHeader } from "../ui/PageHeader";
import { EmptyState, Pagination, PostCardView } from "./PostCard";

export async function KindList({ kind, kicker, title, intro, page, base, sort = "new", tag, publishKind }: { kind: PostKind | PostKind[]; kicker?: string; title: string; intro?: string; page: number; base: string; sort?: "new" | "top"; tag?: string; publishKind?: PostKind }) {
  const [t, locale, user] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const s = user ? db().settings.find((x) => x.userId === user.id) : undefined;
  const { items, hasMore, total } = listPosts({ kind, sort, tag }, page);
  return (
    <div className="mx-auto max-w-[780px]">
      <PageHeader kicker={kicker} title={title} intro={intro}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="meta">
            {total} · {t.common.page} {page}
          </span>
          <span className="flex-1" />
          <Link href={`${base}${base.includes("?") ? "&" : "?"}sort=new`} className={`btn btn-sm ${sort === "new" ? "!border-fg" : "btn-ghost"}`}>
            {t.search.newest}
          </Link>
          <Link href={`${base}${base.includes("?") ? "&" : "?"}sort=top`} className={`btn btn-sm ${sort === "top" ? "!border-fg" : "btn-ghost"}`}>
            {t.reaction.well_argued}
          </Link>
          {publishKind && (
            <Link href={`/publish?kind=${publishKind}`} className="btn btn-sm btn-primary">
              + {t.kind[publishKind]}
            </Link>
          )}
        </div>
      </PageHeader>
      {items.length === 0 ? <EmptyState>{t.common.empty}</EmptyState> : items.map((p) => <PostCardView key={p.id} p={p} t={t} locale={locale} showSensitive={s?.showSensitive} />)}
      <Pagination page={page} hasMore={hasMore} base={`${base}${base.includes("?") ? "&" : "?"}sort=${sort}`} t={t} />
    </div>
  );
}

export type ListSP = Promise<{ page?: string; sort?: string }>;
export async function listParams(sp: ListSP) {
  const s = await sp;
  return { page: Math.max(1, Number(s.page) || 1), sort: (s.sort === "top" ? "top" : "new") as "new" | "top" };
}

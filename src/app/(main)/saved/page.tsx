import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState, PostCardView } from "@/components/post/PostCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { isPublic, toCard } from "@/lib/domain/view";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "Guardados", robots: { index: false } };

export default async function SavedPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/saved");
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const d = db();
  const marks = d.bookmarks.filter((b) => b.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const posts = marks.filter((b) => b.targetType === "post").map((b) => d.posts.find((p) => p.id === b.targetId)).filter((p) => p && isPublic(p)).map((p) => toCard(p!));
  const comments = marks
    .filter((b) => b.targetType === "comment")
    .map((b) => d.comments.find((c) => c.id === b.targetId))
    .filter((c) => c && c.status === "visible")
    .map((c) => ({ c: c!, p: d.posts.find((p) => p.id === c!.postId)! }))
    .filter((x) => x.p && isPublic(x.p));
  return (
    <div className="mx-auto max-w-[780px]">
      <PageHeader title={t.saved.title} intro={locale === "es" ? "Solo tú puedes ver lo que guardas." : "Only you can see what you save."} />
      {posts.length === 0 && comments.length === 0 && <EmptyState>{t.saved.empty}</EmptyState>}
      {posts.map((p) => (
        <PostCardView key={p.id} p={p} t={t} locale={locale} />
      ))}
      {comments.length > 0 && (
        <section className="px-4 py-6 sm:px-6">
          <h2 className="section-title">{t.profile.comments}</h2>
          <ul className="mt-3 divide-y divide-line">
            {comments.map(({ c, p }) => (
              <li key={c.id} className="py-3 text-[0.9375rem]">
                “{c.body}”
                <Link href={`/p/${p.slug}#c-${c.id}`} className="meta mt-1 block underline">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

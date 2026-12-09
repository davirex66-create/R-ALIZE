import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { isPublic } from "@/lib/domain/view";
import { getDict, getLocale } from "@/lib/i18n";
import { ProposeCommunity } from "./ProposeCommunity";

export const metadata = { title: "Comunidades" };

export default async function CommunitiesPage() {
  const [t, locale, user] = await Promise.all([getDict(), getLocale(), getCurrentUser()]);
  const d = db();
  const active = d.communities.filter((c) => c.status === "active");
  const pending = d.communities.filter((c) => c.status === "pending");
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader kicker="/ /" title={t.community.title} intro={locale === "es" ? "Tablones temáticos con normas públicas, moderación transparente y espacio para todas las perspectivas que respeten la convivencia." : "Topic boards with public rules, transparent moderation and room for every perspective that respects the rules."} />
      <ul className="grid border-b border-line sm:grid-cols-2 lg:grid-cols-3">
        {active.map((c) => {
          const posts = d.posts.filter((p) => p.communityId === c.id && isPublic(p)).length;
          const members = d.communityMembers.filter((m) => m.communityId === c.id).length;
          return (
            <li key={c.id} className="border-b border-r border-line">
              <Link href={`/c/${c.slug}`} className="group block h-full p-5 hover:bg-bg-2">
                <span className="font-mono text-xl font-medium group-hover:text-accent">/{c.slug}/</span>
                <span className="mt-1 block text-[0.875rem] text-fg-2">{c.description[locale]}</span>
                <span className="meta mt-3 block">
                  {posts} {t.profile.posts.toLowerCase()} · {members} {t.common.members}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="space-y-6 p-4 sm:p-6">
        {user && <ProposeCommunity />}
        {pending.length > 0 && (
          <section>
            <h2 className="section-title">{t.community.pending}</h2>
            <ul className="mt-3 space-y-2">
              {pending.map((c) => (
                <li key={c.id} className="text-sm">
                  <span className="font-mono">/{c.slug}/</span> — <span className="text-fg-2">{c.description[locale]}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Composer, KindPicker, type ComposerInitial } from "@/components/editor/Composer";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { composerContext, counterpointTarget } from "@/lib/composer";
import { POST_KINDS, type Nature, type PostKind } from "@/lib/db/types";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Publicar", robots: { index: false } };

const DEFAULT_NATURE: Record<PostKind, Nature> = {
  article: "analysis",
  quick: "opinion",
  debate: "opinion",
  investigation: "investigation",
  testimony: "testimony",
  question: "opinion",
  poll: "information",
  counterpoint: "opinion",
};
const DEFAULT_COMMUNITY: Partial<Record<PostKind, string>> = { investigation: "investigations", testimony: "personal", question: "unanswered" };

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ kind?: string; of?: string; tags?: string }> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/publish");
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  if (user.status !== "active")
    return (
      <div className="mx-auto max-w-[860px]">
        <PageHeader title={t.composer.title} intro={t.auth.suspended} />
      </div>
    );
  const kind = POST_KINDS.includes(sp.kind as PostKind) ? (sp.kind as PostKind) : null;
  const target = kind === "counterpoint" ? counterpointTarget(sp.of) : undefined;

  if (!kind || (kind === "counterpoint" && !target))
    return (
      <div className="mx-auto max-w-[860px]">
        <PageHeader kicker="RƎALIZE." title={t.composer.choose} intro="Read. Question. Investigate. Understand." />
        <div className="p-4 sm:p-6">
          <KindPicker />
        </div>
      </div>
    );

  const ctx = composerContext(user, t);
  const initial: ComposerInitial = {
    kind,
    title: "",
    subtitle: "",
    body: "",
    community: target?.communitySlug ?? DEFAULT_COMMUNITY[kind] ?? user.interests[0] ?? "random",
    tags: (sp.tags ?? "").slice(0, 200),
    nature: DEFAULT_NATURE[kind],
    identity: "profile",
    coverUrl: "",
    coverCaption: "",
    sensitive: "",
    publishAt: "",
    lang: locale,
    debateClaim: "",
    hypothesis: "",
    context: "",
    openQuestions: "",
    pollOptions: [],
    footnotes: [],
    eventId: "",
    counterpointOf: target ? { id: target.id, title: target.title, slug: target.slug } : undefined,
    isDraft: false,
  };
  return (
    <div className="mx-auto max-w-[860px]">
      <PageHeader kicker={t.composer.title} title={t.kind[kind]} intro={t.kindHelp[kind]} />
      <div className="p-4 sm:p-6">
        <Composer initial={initial} {...ctx} />
      </div>
    </div>
  );
}

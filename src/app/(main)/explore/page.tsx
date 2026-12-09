import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchBox } from "@/components/ui/SearchBox";
import { db } from "@/lib/db/store";
import { listPosts, rightRail } from "@/lib/domain/feed";
import { isPublic } from "@/lib/domain/view";
import { getDict, getLocale } from "@/lib/i18n";
import type { PostKind } from "@/lib/db/types";

export const metadata = { title: "Explorar" };

const SECTIONS: { href: string; kind?: PostKind; label: string; desc: { es: string; en: string } }[] = [
  { href: "/now", label: "World Now", desc: { es: "Actualidad internacional con verificación por niveles.", en: "World news with layered verification." } },
  { href: "/articles", kind: "article", label: "Beyond the Headlines", desc: { es: "Análisis en profundidad.", en: "In-depth analysis." } },
  { href: "/debates", kind: "debate", label: "Debates", desc: { es: "Argumentos ordenados, no bandos.", en: "Organised arguments, not sides." } },
  { href: "/investigations", kind: "investigation", label: "Investigations", desc: { es: "Investigación colectiva y documentada.", en: "Collective, documented investigation." } },
  { href: "/counterpoints", kind: "counterpoint", label: "The Other Side", desc: { es: "Respuestas argumentadas.", en: "Reasoned replies." } },
  { href: "/unanswered", kind: "question", label: "Unanswered", desc: { es: "Preguntas todavía sin resolver.", en: "Questions still unanswered." } },
  { href: "/archive", label: "The Archive", desc: { es: "Archivo histórico.", en: "Historical archive." } },
  { href: "/manifesto", label: "The Manifesto", desc: { es: "Por qué existimos.", en: "Why we exist." } },
];

export default async function ExplorePage() {
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const r = rightRail();
  const d = db();
  // «Explorar perspectivas diferentes»: comunidades con menos actividad reciente.
  const quiet = d.communities
    .filter((c) => c.status === "active")
    .map((c) => ({ c, n: d.posts.filter((p) => p.communityId === c.id && isPublic(p)).length }))
    .sort((a, b) => a.n - b.n)
    .slice(0, 6);
  const beyond = listPosts({ tag: "beyond-the-headlines" }, 1, 3).items;
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader kicker="RƎALIZE." title={t.nav.explore} intro="Read. Question. Investigate. Understand.">
        <SearchBox placeholder={t.home.searchPlaceholder} label={t.nav.search} />
      </PageHeader>
      <ul className="grid gap-px border-b border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {SECTIONS.map((s) => (
          <li key={s.href} className="bg-bg">
            <Link href={s.href} className="group block h-full p-5 hover:bg-bg-2">
              <span className="font-display text-lg font-bold uppercase leading-none group-hover:text-accent">{s.label}</span>
              <span className="mt-2 block text-[0.8125rem] text-fg-2">{s.desc[locale]}</span>
            </Link>
          </li>
        ))}
      </ul>
      {beyond.length > 0 && (
        <section className="px-4 py-8 sm:px-6">
          <h2 className="section-title">{t.home.beyond}</h2>
          <ul className="mt-4 space-y-4">
            {beyond.map((p) => (
              <li key={p.id}>
                <Link href={`/p/${p.slug}`} className="font-display text-2xl font-bold leading-tight hover:underline">
                  {p.title}
                </Link>
                <p className="mt-1 font-serif text-fg-2">{p.excerpt}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="border-t border-line px-4 py-8 sm:px-6">
        <h2 className="section-title">{locale === "es" ? "Fuera de tu burbuja" : "Outside your bubble"}</h2>
        <p className="mt-2 text-sm text-fg-2">{locale === "es" ? "Comunidades con menos atención. Explorar perspectivas diferentes es voluntario." : "Communities getting less attention. Exploring different perspectives is voluntary."}</p>
        <ul className="mt-4 grid gap-px bg-line sm:grid-cols-3">
          {quiet.map(({ c }) => (
            <li key={c.id} className="bg-bg">
              <Link href={`/c/${c.slug}`} className="block p-4 hover:bg-bg-2">
                <span className="font-mono text-accent">/{c.slug}/</span>
                <span className="mt-1 block text-[0.8125rem] text-fg-2">{c.description[locale]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="border-t border-line px-4 py-8 sm:px-6">
        <h2 className="section-title">{t.right.trending}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {r.trendingTags.map((x) => (
            <li key={x.tag}>
              <Link href={`/search?q=${encodeURIComponent(x.tag)}`} className="tag !text-sm hover:border-fg">
                #{x.tag}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

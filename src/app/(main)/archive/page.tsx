import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { db } from "@/lib/db/store";
import { POST_KINDS, type PostKind } from "@/lib/db/types";
import { isPublic } from "@/lib/domain/view";
import { fmtDate } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "The Archive" };

/** THE ARCHIVE: archivo histórico, agrupado por mes, solo artículos e investigaciones por defecto. */
export default async function ArchivePage({ searchParams }: { searchParams: Promise<{ kind?: string; year?: string }> }) {
  const sp = await searchParams;
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const kind = POST_KINDS.includes(sp.kind as PostKind) ? (sp.kind as PostKind) : undefined;
  const all = db()
    .posts.filter((p) => isPublic(p) && (kind ? p.kind === kind : ["article", "investigation", "counterpoint"].includes(p.kind)))
    .sort((a, b) => b.publishAt.localeCompare(a.publishAt));
  const years = [...new Set(all.map((p) => p.publishAt.slice(0, 4)))];
  const posts = sp.year ? all.filter((p) => p.publishAt.startsWith(sp.year!)) : all;
  const groups = new Map<string, typeof posts>();
  for (const p of posts) {
    const k = p.publishAt.slice(0, 7);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const q = (o: Record<string, string | undefined>) => "/archive?" + new URLSearchParams(Object.entries({ kind, year: sp.year, ...o }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="mx-auto max-w-[780px]">
      <PageHeader kicker="RƎALIZE." title="The Archive" intro={locale === "es" ? "Archivo histórico de artículos, investigaciones y contrapuntos. Lo publicado no desaparece en silencio: las correcciones quedan a la vista." : "Historical archive of articles, investigations and counterpoints. Nothing published disappears silently: corrections stay visible."}>
        <div className="flex flex-wrap gap-1.5">
          <Link href={q({ kind: undefined })} className={`tag ${!kind ? "tag-solid" : ""}`}>
            {t.common.all}
          </Link>
          {(["article", "investigation", "counterpoint", "debate", "quick"] as PostKind[]).map((k) => (
            <Link key={k} href={q({ kind: k })} className={`tag ${kind === k ? "tag-solid" : ""}`}>
              {t.kind[k]}
            </Link>
          ))}
          <span className="mx-2 border-l border-line" />
          {years.map((y) => (
            <Link key={y} href={q({ year: sp.year === y ? undefined : y })} className={`tag ${sp.year === y ? "tag-solid" : ""}`}>
              {y}
            </Link>
          ))}
        </div>
      </PageHeader>
      <div className="px-4 sm:px-6">
        {[...groups.entries()].map(([month, ps]) => (
          <section key={month} className="py-6">
            <h2 className="section-title">{fmtDate(month + "-01T00:00:00Z", locale, { month: "long", year: "numeric" })}</h2>
            <ol className="mt-3 divide-y divide-line">
              {ps.map((p) => (
                <li key={p.id} className="grid grid-cols-[4.5rem_1fr] gap-3 py-2.5">
                  <time className="meta pt-0.5" dateTime={p.publishAt}>
                    {fmtDate(p.publishAt, locale, { day: "2-digit", month: "short" })}
                  </time>
                  <div>
                    <Link href={`/p/${p.slug}`} className="font-display font-bold leading-snug hover:underline">
                      {p.title}
                    </Link>
                    <p className="meta">
                      {t.kind[p.kind]} · {t.nature[p.nature]}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
        {posts.length === 0 && <p className="py-12 text-center font-serif text-fg-2">{t.common.empty}</p>}
      </div>
    </div>
  );
}

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { DemoBadge } from "@/components/ui/Badges";
import { db } from "@/lib/db/store";
import { isPublic } from "@/lib/domain/view";
import { relTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "World Now" };
const VCLS = { confirmed: "text-ok border-ok", developing: "text-warn border-warn", unverified: "text-accent border-accent" } as const;

export default async function NowPage() {
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const d = db();
  const events = [...d.events].sort((a, b) => (b.updates[0]?.at ?? b.createdAt).localeCompare(a.updates[0]?.at ?? a.createdAt));
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader kicker="RƎALIZE." title={t.now.title} intro={t.now.intro}>
        <p className="border-l-2 border-warn pl-3 font-mono text-[0.75rem] text-fg-2">{t.now.demoNotice}</p>
      </PageHeader>
      <div className="flex flex-wrap gap-4 border-b border-line px-4 py-3 font-mono text-[0.6875rem] uppercase sm:px-6">
        {(["confirmed", "developing", "unverified"] as const).map((v) => (
          <span key={v} className={VCLS[v].split(" ")[0]}>
            ● {t.now.verification[v]}
          </span>
        ))}
      </div>
      <ul>
        {events.map((e) => {
          const related = d.posts.filter((p) => p.eventId === e.id && isPublic(p)).length;
          const last = e.updates[0];
          return (
            <li key={e.id} className="border-b border-line">
              <Link href={`/now/${e.slug}`} className="group grid gap-4 px-4 py-6 hover:bg-bg-2 sm:grid-cols-[1fr_auto] sm:px-6">
                <div>
                  <p className="flex flex-wrap items-center gap-2">
                    <span className={`border px-1.5 font-mono text-[0.625rem] uppercase ${VCLS[e.status]}`}>{t.now.verification[e.status]}</span>
                    <span className="meta">
                      {e.region} · {e.category}
                    </span>
                    {e.isDemo && <DemoBadge t={t} />}
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold leading-tight group-hover:underline">{e.title}</h2>
                  <p className="mt-2 font-serif text-fg-2">{e.summary}</p>
                  {last && (
                    <p className="mt-3 border-l-2 border-line-strong pl-3 text-[0.875rem]">
                      <span className="meta">{relTime(last.at, locale)} · </span>
                      {last.text}
                    </p>
                  )}
                </div>
                <div className="font-mono text-[0.75rem] text-fg-3 sm:text-right">
                  {e.updates.length} updates
                  <br />
                  {related} posts
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

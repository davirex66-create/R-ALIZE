import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { db } from "@/lib/db/store";
import { fmtDateTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "Transparencia" };

/** Informe de transparencia calculado en tiempo real a partir de los registros. */
export default async function TransparencyPage() {
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const es = locale === "es";
  const d = db();
  const actions = [...d.moderationActions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const byAction = new Map<string, number>();
  for (const a of actions) byAction.set(a.action, (byAction.get(a.action) ?? 0) + 1);
  const byReason = new Map<string, number>();
  for (const r of d.reports) byReason.set(r.reason, (byReason.get(r.reason) ?? 0) + 1);
  const appeals = d.appeals;
  const reversed = appeals.filter((a) => a.status === "reversed").length;
  const resolvedAppeals = appeals.filter((a) => a.status !== "open").length;
  const stat = (n: number | string, l: string) => (
    <div className="bg-bg p-4">
      <dd className="font-mono text-3xl">{n}</dd>
      <dt className="text-[0.8125rem] text-fg-2">{l}</dt>
    </div>
  );
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader
        kicker={es ? "Informe en tiempo real" : "Live report"}
        title={es ? "Transparencia" : "Transparency"}
        intro={es ? "Datos reales de moderación de esta instancia, calculados a partir del registro público. Inspirado en las obligaciones de transparencia del Reglamento de Servicios Digitales (UE) 2022/2065." : "Real moderation data from this instance, computed from the public log. Inspired by the transparency obligations of the EU Digital Services Act (Regulation 2022/2065)."}
      />
      <div className="space-y-10 px-4 py-8 sm:px-6">
        <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {stat(d.reports.length, es ? "reportes recibidos" : "reports received")}
          {stat(d.reports.filter((r) => r.status === "open").length, es ? "reportes pendientes" : "pending reports")}
          {stat(actions.length, es ? "decisiones registradas" : "logged decisions")}
          {stat(resolvedAppeals ? `${Math.round((reversed / resolvedAppeals) * 100)}%` : "—", es ? `apelaciones aceptadas (${reversed}/${resolvedAppeals})` : `appeals upheld for user (${reversed}/${resolvedAppeals})`)}
        </dl>
        <div className="grid gap-8 sm:grid-cols-2">
          <section>
            <h2 className="section-title">{es ? "Decisiones por tipo" : "Decisions by type"}</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {[...byAction.entries()].map(([k, n]) => (
                <li key={k} className="flex justify-between border-b border-dotted border-line py-1">
                  <span className="font-mono">{k}</span>
                  <span className="font-mono">{n}</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="section-title">{es ? "Reportes por motivo" : "Reports by reason"}</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {[...byReason.entries()].map(([k, n]) => (
                <li key={k} className="flex justify-between border-b border-dotted border-line py-1">
                  <span>{t.report.reasons[k as keyof typeof t.report.reasons] ?? k}</span>
                  <span className="font-mono">{n}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section>
          <h2 className="section-title">{es ? "Registro público de decisiones" : "Public decision log"}</h2>
          <p className="mt-2 text-[0.8125rem] text-fg-3">{es ? "Se muestra el rol de quien decide, no su identidad, para evitar el acoso a moderadores." : "The decision-maker's role is shown, not their identity, to prevent harassment of moderators."}</p>
          <ol className="mt-3 divide-y divide-line">
            {actions.slice(0, 100).map((a) => {
              const post = a.targetType === "post" ? d.posts.find((p) => p.id === a.targetId) : undefined;
              const appeal = d.appeals.find((x) => x.actionId === a.id);
              return (
                <li key={a.id} className="py-3 text-sm">
                  <p className="flex flex-wrap gap-x-3 font-mono text-[0.75rem]">
                    <span className="text-fg-3">{fmtDateTime(a.createdAt, locale)}</span>
                    <span className="uppercase text-accent">{a.action}</span>
                    <span className="text-fg-2">
                      {a.targetType} · {a.actorRole}
                    </span>
                    {a.reversedAt && <span className="text-ok">{es ? "revertida" : "reversed"}</span>}
                    {appeal && <span className="text-warn">{es ? "apelación" : "appeal"}: {appeal.status}</span>}
                  </p>
                  <p className="mt-1">{a.reason}</p>
                  {a.rule && <p className="meta">{a.rule}</p>}
                  {post && post.status === "published" && (
                    <Link href={`/p/${post.slug}`} className="meta underline">
                      {post.title}
                    </Link>
                  )}
                </li>
              );
            })}
            {actions.length === 0 && <li className="py-3 text-fg-2">{t.common.empty}</li>}
          </ol>
        </section>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { isAdmin, isEditor, isModerator } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";
import { authorOfPost, isPublic } from "@/lib/domain/view";
import { fmtDateTime, relTime } from "@/lib/format";
import { getDict, getLocale } from "@/lib/i18n";
import { htmlToText } from "@/lib/util";
import { AnnouncementForm, AppealDecisionForm, BigPictureForm, CommunityDecisionForm, DailyQuestionForm, ModerateForm, RoleForm, RulesForm } from "./AdminForms";

export const metadata: Metadata = { title: "Moderación", robots: { index: false } };

const MOD_TABS = ["dashboard", "reports", "appeals", "users", "communities", "spam", "log"] as const;
const ALL_TABS = [...MOD_TABS, "editorial"] as const;
type Tab = (typeof ALL_TABS)[number];

const POST_ACTIONS = ["add_context", "mark_sensitive", "hide_post", "lock_post", "dismiss_report"];
const COMMENT_ACTIONS = ["hide_comment", "dismiss_report"];
const USER_ACTIONS = ["suspend_user", "dismiss_report"];

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const mod = isModerator(user);
  const editor = isEditor(user);
  if (!mod && !editor)
    return (
      <div className="mx-auto max-w-[780px]">
        <PageHeader title={t.admin.title} intro={t.admin.noAccess} />
      </div>
    );
  const sp = await searchParams;
  const tabs: readonly Tab[] = mod ? (editor ? ALL_TABS : MOD_TABS) : ["editorial"];
  const tab: Tab = tabs.includes(sp.tab as Tab) ? (sp.tab as Tab) : tabs[0];
  const d = db();
  const A = t.admin;
  const label: Record<Tab, string> = { dashboard: A.dashboard, reports: A.reports, appeals: A.appeals, users: A.users, communities: A.communities, spam: A.spam, log: A.log, editorial: A.editorial };
  const openReports = d.reports.filter((r) => r.status === "open");
  const openAppeals = d.appeals.filter((a) => a.status === "open");
  const now = Date.now();
  const day = 86_400_000;

  const describeTarget = (type: string, id: string) => {
    if (type === "post") {
      const p = d.posts.find((x) => x.id === id);
      if (!p) return { label: "[eliminado]", href: undefined as string | undefined, text: "" };
      return { label: p.title, href: `/p/${p.slug}`, text: htmlToText(p.body).slice(0, 300) };
    }
    if (type === "comment") {
      const c = d.comments.find((x) => x.id === id);
      const p = c && d.posts.find((x) => x.id === c.postId);
      return { label: c ? `Comentario en «${p?.title.slice(0, 60)}»` : "[eliminado]", href: p ? `/p/${p.slug}#c-${id}` : undefined, text: c?.body.slice(0, 300) ?? "" };
    }
    const u = d.users.find((x) => x.id === id || x.handle === id);
    return { label: u ? `@${u.handle}` : "[—]", href: u ? `/u/${u.handle}` : undefined, text: u?.bio ?? "" };
  };

  return (
    <div className="mx-auto max-w-[1000px]">
      <PageHeader kicker={`${t.nav.admin} · ${user.role}`} title={A.title} intro={locale === "es" ? "Todas las decisiones requieren motivo público, se registran y pueden apelarse. Nadie puede editar el contenido de otra persona." : "Every decision requires a public reason, is logged and can be appealed. Nobody can edit another person's content."} />
      <nav className="no-scrollbar flex overflow-x-auto border-b border-line px-2 sm:px-4" aria-label={A.title}>
        {tabs.map((k) => (
          <Link key={k} href={`/admin?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold ${tab === k ? "border-accent" : "border-transparent text-fg-2"}`}>
            {label[k]}
            {k === "reports" && openReports.length > 0 && <span className="ml-1.5 bg-accent-strong px-1 font-mono text-[0.625rem] text-white">{openReports.length}</span>}
            {k === "appeals" && openAppeals.length > 0 && <span className="ml-1.5 bg-accent-strong px-1 font-mono text-[0.625rem] text-white">{openAppeals.length}</span>}
          </Link>
        ))}
      </nav>

      <div className="px-4 py-6 sm:px-6">
        {tab === "dashboard" && (
          <div className="space-y-8">
            <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
              {[
                [d.users.filter((u) => u.status !== "deleted").length, "usuarios"],
                [d.users.filter((u) => now - Date.parse(u.createdAt) < 7 * day).length, "altas (7 días)"],
                [d.posts.filter((p) => isPublic(p)).length, "publicaciones"],
                [d.posts.filter((p) => now - Date.parse(p.createdAt) < day).length, "publicaciones (24 h)"],
                [d.comments.length, "comentarios"],
                [d.sources.length, "fuentes"],
                [openReports.length, "reportes abiertos"],
                [openAppeals.length, "apelaciones abiertas"],
              ].map(([n, l]) => (
                <div key={String(l)} className="bg-bg p-4">
                  <dd className="font-mono text-3xl">{n}</dd>
                  <dt className="text-[0.8125rem] text-fg-2">{l}</dt>
                </div>
              ))}
            </dl>
            <section>
              <h2 className="section-title">Últimos reportes</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {openReports.slice(0, 5).map((r) => (
                  <li key={r.id} className="py-2">
                    <span className="font-mono text-accent">{r.reason}</span> · {describeTarget(r.targetType, r.targetId).label} · <span className="meta">{relTime(r.createdAt, locale)}</span>
                  </li>
                ))}
                {openReports.length === 0 && <li className="py-2 text-fg-2">{t.common.empty}</li>}
              </ul>
            </section>
          </div>
        )}

        {tab === "reports" && (
          <ul className="space-y-6">
            {openReports.map((r) => {
              const target = describeTarget(r.targetType, r.targetId);
              const reporter = d.users.find((u) => u.id === r.reporterId);
              const others = d.reports.filter((x) => x.targetId === r.targetId && x.id !== r.id).length;
              return (
                <li key={r.id} className="border border-line p-4">
                  <p className="flex flex-wrap gap-x-3 font-mono text-[0.75rem]">
                    <span className="uppercase text-accent">{t.report.reasons[r.reason]}</span>
                    <span className="text-fg-3">{fmtDateTime(r.createdAt, locale)}</span>
                    <span className="text-fg-2">por @{reporter?.handle ?? "—"}</span>
                    {others > 0 && <span className="text-warn">+{others} reportes más sobre el mismo objetivo</span>}
                  </p>
                  <p className="mt-2 font-semibold">
                    {r.targetType}:{" "}
                    {target.href ? (
                      <Link href={target.href} className="underline" target="_blank">
                        {target.label}
                      </Link>
                    ) : (
                      target.label
                    )}
                  </p>
                  {target.text && <blockquote className="mt-2 border-l-2 border-line-strong pl-3 text-sm text-fg-2">{target.text}</blockquote>}
                  {r.details && <p className="mt-2 text-sm">Detalle: {r.details}</p>}
                  <div className="mt-4 border-t border-line pt-4">
                    <ModerateForm targetId={r.targetId} reportId={r.id} actions={r.targetType === "post" ? POST_ACTIONS : r.targetType === "comment" ? COMMENT_ACTIONS : USER_ACTIONS} />
                  </div>
                </li>
              );
            })}
            {openReports.length === 0 && <p className="text-fg-2">{t.common.empty}</p>}
          </ul>
        )}

        {tab === "appeals" && (
          <ul className="space-y-6">
            {openAppeals.map((a) => {
              const action = d.moderationActions.find((m) => m.id === a.actionId);
              const appellant = d.users.find((u) => u.id === a.userId);
              const own = action?.actorId === user.id;
              const target = action ? describeTarget(action.targetType, action.targetId) : undefined;
              return (
                <li key={a.id} className="border border-line p-4">
                  <p className="font-mono text-[0.75rem] text-fg-2">
                    {fmtDateTime(a.createdAt, locale)} · @{appellant?.handle}
                  </p>
                  <p className="mt-2 text-sm">
                    <b>Decisión apelada:</b> <span className="font-mono text-accent">{action?.action}</span> — {action?.reason}
                  </p>
                  {target?.href && (
                    <Link href={target.href} className="meta underline" target="_blank">
                      {target.label}
                    </Link>
                  )}
                  <blockquote className="mt-2 border-l-2 border-accent pl-3 text-[0.9375rem]">{a.text}</blockquote>
                  {own ? <p className="mt-3 text-sm text-warn">Tú tomaste la decisión original: la apelación debe revisarla otra persona.</p> : <AppealDecisionForm appealId={a.id} />}
                </li>
              );
            })}
            {openAppeals.length === 0 && <p className="text-fg-2">{t.common.empty}</p>}
          </ul>
        )}

        {tab === "users" && (
          <div>
            <form action="/admin" className="mb-4 flex gap-2">
              <input type="hidden" name="tab" value="users" />
              <input name="q" defaultValue={sp.q} className="input max-w-xs font-mono" placeholder="@usuario" aria-label="Buscar usuario" />
              <button className="btn">{t.common.filter}</button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line font-mono text-[0.6875rem] uppercase text-fg-3">
                  <tr>
                    <th className="py-2 pr-3">Usuario</th>
                    <th className="pr-3">Estado</th>
                    <th className="pr-3">Alta</th>
                    <th className="pr-3">Publ.</th>
                    <th className="pr-3">Reportes</th>
                    <th>{isAdmin(user) ? "Rol" : ""}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.users
                    .filter((u) => u.status !== "deleted" && (!sp.q || u.handle.toLowerCase().includes(sp.q.toLowerCase().replace("@", ""))))
                    .slice(0, 100)
                    .map((u) => (
                      <tr key={u.id}>
                        <td className="py-2 pr-3">
                          <Link href={`/u/${u.handle}`} className="hover:underline">
                            @{u.handle}
                          </Link>
                          <span className="block text-[0.75rem] text-fg-3">{u.role}</span>
                        </td>
                        <td className={`pr-3 ${u.status === "suspended" ? "text-accent" : ""}`}>{u.status}</td>
                        <td className="pr-3 font-mono text-[0.75rem]">{u.createdAt.slice(0, 10)}</td>
                        <td className="pr-3 font-mono">{d.posts.filter((p) => p.authorId === u.id).length}</td>
                        <td className="pr-3 font-mono">{d.reports.filter((r) => r.targetId === u.id || d.posts.some((p) => p.id === r.targetId && p.authorId === u.id)).length}</td>
                        <td className="space-y-2 py-2">
                          {isAdmin(user) && u.id !== user.id && <RoleForm userId={u.id} role={u.role} />}
                          {u.id !== user.id && (
                            <Link href={`/admin/moderate?type=user&id=${u.id}`} className="font-mono text-[0.75rem] underline">
                              {u.status === "suspended" ? "levantar suspensión / sancionar" : "sancionar"}
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "communities" && (
          <div className="space-y-8">
            <section>
              <h2 className="section-title">{t.community.pending}</h2>
              <ul className="mt-3 space-y-4">
                {d.communities
                  .filter((c) => c.status === "pending")
                  .map((c) => (
                    <li key={c.id} className="border border-line p-4">
                      <p className="font-mono text-lg">/{c.slug}/</p>
                      <p className="font-semibold">{c.name}</p>
                      <p className="text-sm text-fg-2">{c.description.es}</p>
                      <p className="meta">propuesta por @{d.users.find((u) => u.id === c.createdBy)?.handle}</p>
                      <CommunityDecisionForm communityId={c.id} />
                    </li>
                  ))}
                {!d.communities.some((c) => c.status === "pending") && <li className="text-fg-2">{t.common.empty}</li>}
              </ul>
            </section>
            <section>
              <h2 className="section-title">{t.community.rules}</h2>
              <ul className="mt-3 space-y-2">
                {d.communities
                  .filter((c) => c.status === "active")
                  .map((c) => (
                    <li key={c.id}>
                      <details className="border border-line">
                        <summary className="cursor-pointer px-3 py-2 font-mono">/{c.slug}/</summary>
                        <div className="border-t border-line p-3">
                          <RulesForm communityId={c.id} rules={c.rules} />
                        </div>
                      </details>
                    </li>
                  ))}
              </ul>
            </section>
          </div>
        )}

        {tab === "spam" && <SpamSignals />}

        {tab === "log" && (
          <div className="space-y-8">
            <section>
              <h2 className="section-title">Registro de acciones administrativas</h2>
              <ol className="mt-3 divide-y divide-line font-mono text-[0.75rem]">
                {[...d.audit]
                  .reverse()
                  .slice(0, 200)
                  .map((a) => (
                    <li key={a.id} className="py-1.5">
                      <span className="text-fg-3">{fmtDateTime(a.createdAt, locale)}</span> · @{d.users.find((u) => u.id === a.actorId)?.handle ?? "—"} · <span className="text-accent">{a.action}</span> · <span className="text-fg-2">{a.details}</span>
                    </li>
                  ))}
                {d.audit.length === 0 && <li className="py-2 text-fg-2">{t.common.empty}</li>}
              </ol>
            </section>
            <Link href="/transparency" className="btn btn-sm">
              {t.footer.transparency} →
            </Link>
          </div>
        )}

        {tab === "editorial" && (
          <div className="space-y-10">
            <section>
              <h2 className="section-title mb-3">The Big Picture</h2>
              <BigPictureForm
                current={d.site.bigPictureId}
                posts={d.posts.filter((p) => isPublic(p) && ["article", "investigation", "counterpoint"].includes(p.kind)).map((p) => ({ id: p.id, title: `${p.title} — ${authorOfPost(p).name}` }))}
              />
            </section>
            <section>
              <h2 className="section-title mb-3">The Daily Question</h2>
              <DailyQuestionForm es={d.site.dailyQuestion.es} en={d.site.dailyQuestion.en} />
            </section>
            {isAdmin(user) && (
              <section>
                <h2 className="section-title mb-3">Aviso general</h2>
                <AnnouncementForm active={d.announcements.find((a) => a.active)?.text} />
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Señales automáticas de posible spam o manipulación. Solo informan: la decisión es humana. */
function SpamSignals() {
  const d = db();
  const now = Date.now();
  const hour = 3_600_000;
  const burst = d.users
    .map((u) => ({ u, n: d.posts.filter((p) => p.authorId === u.id && now - Date.parse(p.createdAt) < hour).length + d.comments.filter((c) => c.authorId === u.id && now - Date.parse(c.createdAt) < hour).length }))
    .filter((x) => x.n >= 15);
  const bodies = new Map<string, string[]>();
  for (const p of d.posts) {
    const k = htmlToText(p.body).toLowerCase().slice(0, 200);
    if (k.length > 30) bodies.set(k, [...(bodies.get(k) ?? []), p.slug]);
  }
  const dupes = [...bodies.values()].filter((v) => v.length > 1);
  const multiReported = d.posts
    .map((p) => ({ p, n: new Set(d.reports.filter((r) => r.targetId === p.id && ["spam", "scam", "coordinated", "malware"].includes(r.reason)).map((r) => r.reporterId)).size }))
    .filter((x) => x.n >= 1);
  const freshVotes = d.posts
    .map((p) => {
      const rs = d.reactions.filter((r) => r.targetId === p.id);
      const fresh = rs.filter((r) => {
        const u = d.users.find((x) => x.id === r.userId);
        return u && Date.parse(r.createdAt) - Date.parse(u.createdAt) < 24 * hour;
      }).length;
      return { p, fresh, total: rs.length };
    })
    .filter((x) => x.total >= 4 && x.fresh / x.total > 0.5);
  const newLinkers = d.users.filter((u) => now - Date.parse(u.createdAt) < 24 * hour && d.posts.some((p) => p.authorId === u.id && /https?:\/\//.test(p.body)));

  const Block = ({ title, children, empty }: { title: string; children: React.ReactNode; empty: boolean }) => (
    <section>
      <h2 className="section-title">{title}</h2>
      <div className="mt-3 text-sm">{empty ? <p className="text-fg-2">Sin señales.</p> : children}</div>
    </section>
  );
  return (
    <div className="space-y-8">
      <p className="border-l-2 border-warn pl-3 text-sm text-fg-2">Las señales automáticas no sancionan a nadie: ayudan a priorizar la revisión humana.</p>
      <Block title="Ráfagas de actividad (≥15 acciones en 1 h)" empty={!burst.length}>
        <ul>{burst.map((x) => <li key={x.u.id}>@{x.u.handle} — {x.n}</li>)}</ul>
      </Block>
      <Block title="Reportes de spam / estafa / manipulación" empty={!multiReported.length}>
        <ul>
          {multiReported.map((x) => (
            <li key={x.p.id}>
              <Link href={`/p/${x.p.slug}`} className="underline">
                {x.p.title}
              </Link>{" "}
              — {x.n} denunciante(s)
            </li>
          ))}
        </ul>
      </Block>
      <Block title="Contenido duplicado" empty={!dupes.length}>
        <ul>{dupes.map((v, i) => <li key={i}>{v.join(" · ")}</li>)}</ul>
      </Block>
      <Block title="Valoraciones mayoritariamente de cuentas nuevas" empty={!freshVotes.length}>
        <ul>{freshVotes.map((x) => <li key={x.p.id}>{x.p.title} — {x.fresh}/{x.total}</li>)}</ul>
      </Block>
      <Block title="Cuentas de < 24 h publicando enlaces" empty={!newLinkers.length}>
        <ul>{newLinkers.map((u) => <li key={u.id}>@{u.handle}</li>)}</ul>
      </Block>
    </div>
  );
}

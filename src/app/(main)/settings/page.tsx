import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutOthersAction, resetRecommendationsAction, startTotpAction } from "@/app/actions/settings";
import { SubmitButton } from "@/components/forms/Form";
import { PrefSwitchers } from "@/components/shell/PrefSwitchers";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { otpauthUri } from "@/lib/auth/totp";
import { db } from "@/lib/db/store";
import { fmtDateTime } from "@/lib/format";
import { getDict, getLocale, getTheme } from "@/lib/i18n";
import { AppealForm, DeleteAccountForm, FeedForm, PasswordForm, PrivacyForm, ProfileForm, PseudonymForm, TotpConfirmForm } from "./SettingsForms";

export const metadata: Metadata = { title: "Configuración", robots: { index: false } };

const TABS = ["profile", "identities", "feed", "privacy", "security", "data", "sanctions", "appearance"] as const;
type Tab = (typeof TABS)[number];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; welcome?: string; reset?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings");
  const sp = await searchParams;
  const [t, locale, theme] = await Promise.all([getDict(), getLocale(), getTheme()]);
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "profile";
  const d = db();
  const s = d.settings.find((x) => x.userId === user.id)!;
  const pseudonyms = d.pseudonyms.filter((p) => p.ownerId === user.id);
  const sanctions = d.moderationActions.filter((a) => a.affectedUserId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sessions = d.sessions.filter((x) => x.userId === user.id && !x.pending2fa);
  const S = t.settings;
  const label: Record<Tab, string> = { profile: S.profile, identities: S.identities, feed: S.feed, privacy: S.privacy, security: S.security, data: S.data, sanctions: S.sanctions, appearance: S.appearance };

  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader title={S.title} />
      {sp.welcome && (
        <p role="status" className="border-b border-line bg-bg-2 px-6 py-3 text-sm">
          {locale === "es" ? "Bienvenido/a a RƎALIZE. Completa tu perfil y elige tus intereses. Todo es opcional." : "Welcome to RƎALIZE. Complete your profile and pick your interests. Everything is optional."}{" "}
          <Link href="/manifesto" className="underline">
            The Manifesto →
          </Link>
        </p>
      )}
      <div className="md:grid md:grid-cols-[200px_1fr]">
        <nav aria-label={S.title} className="no-scrollbar flex overflow-x-auto border-b border-line md:block md:border-b-0 md:border-r">
          {TABS.map((k) => (
            <Link key={k} href={`/settings?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`block whitespace-nowrap border-l-2 px-4 py-2.5 text-sm ${tab === k ? "border-accent bg-bg-2 font-semibold" : "border-transparent text-fg-2 hover:text-fg"}`}>
              {label[k]}
            </Link>
          ))}
        </nav>
        <section className="min-w-0 p-4 sm:p-6" aria-label={label[tab]}>
          <h2 className="section-title mb-5">{label[tab]}</h2>

          {tab === "profile" && (
            <ProfileForm
              user={{ displayName: user.displayName, bio: user.bio, avatarUrl: user.avatarUrl, interests: user.interests }}
              communities={d.communities.filter((c) => c.status === "active").map((c) => ({ slug: c.slug, label: c.name }))}
            />
          )}

          {tab === "identities" && (
            <div className="space-y-6">
              <ul className="divide-y divide-line">
                {pseudonyms.map((p) => (
                  <li key={p.id} className="py-3">
                    <Link href={`/u/~${p.handle}`} className="font-semibold hover:underline">
                      {p.displayName}
                    </Link>{" "}
                    <span className="meta">~{p.handle}</span>
                    {p.bio && <p className="text-sm text-fg-2">{p.bio}</p>}
                  </li>
                ))}
                {pseudonyms.length === 0 && <li className="py-3 text-fg-2">{t.identity.noPseudonyms}</li>}
              </ul>
              {pseudonyms.length < 3 && <PseudonymForm />}
              <p className="border-l-2 border-warn pl-3 text-[0.8125rem] text-fg-2">{t.identity.anonHelp}</p>
            </div>
          )}

          {tab === "feed" && (
            <div className="space-y-8">
              {sp.reset && <p className="text-sm text-ok">✓ {S.resetDone}</p>}
              <FeedForm s={s} />
              <div className="border-t border-line pt-5">
                <p className="text-sm text-fg-2">
                  {locale === "es" ? "Señales implícitas guardadas (comunidades que has leído):" : "Stored implicit signals (communities you have read):"}{" "}
                  <span className="font-mono">{Object.entries(s.affinity).map(([k, v]) => `/${k}/ ${v}`).join(" · ") || "—"}</span>
                </p>
                <form action={resetRecommendationsAction} className="mt-3">
                  <SubmitButton className="btn btn-sm">{S.resetHistory}</SubmitButton>
                </form>
                <Link href="/algorithm" className="meta mt-3 inline-block underline">
                  {t.footer.algorithm} →
                </Link>
              </div>
            </div>
          )}

          {tab === "privacy" && <PrivacyForm s={s} />}

          {tab === "security" && (
            <div className="space-y-10">
              <div>
                <h3 className="font-display font-bold uppercase">{S.twoFactor}</h3>
                <p className="mt-1 text-sm">
                  {user.totpEnabled ? <span className="text-ok">● {S.twoFactorOn}</span> : <span className="text-fg-2">○ {S.twoFactorOff}</span>}
                </p>
                <div className="mt-3">
                  {user.totpEnabled ? (
                    <TotpConfirmForm disable />
                  ) : user.totpSecret ? (
                    <div className="space-y-3">
                      <p className="text-sm text-fg-2">{S.scanSecret}</p>
                      <code className="block break-all border border-line bg-bg-2 p-3 font-mono text-sm tracking-widest">{user.totpSecret}</code>
                      <code className="block break-all font-mono text-[0.6875rem] text-fg-3">{otpauthUri(user.totpSecret, user.handle)}</code>
                      <TotpConfirmForm />
                    </div>
                  ) : (
                    <form action={startTotpAction}>
                      <SubmitButton>{S.enable2fa}</SubmitButton>
                    </form>
                  )}
                </div>
              </div>
              <div>
                <h3 className="mb-3 font-display font-bold uppercase">{S.changePassword}</h3>
                <PasswordForm />
              </div>
              <div>
                <h3 className="font-display font-bold uppercase">Sessions ({sessions.length})</h3>
                <ul className="mt-2 space-y-1 font-mono text-[0.75rem] text-fg-2">
                  {sessions.map((x) => (
                    <li key={x.id}>
                      {fmtDateTime(x.createdAt, locale)} — {x.userAgent?.slice(0, 80) ?? "?"}
                    </li>
                  ))}
                </ul>
                <form action={logoutOthersAction} className="mt-3">
                  <SubmitButton className="btn btn-sm">{S.sessions}</SubmitButton>
                </form>
              </div>
            </div>
          )}

          {tab === "data" && (
            <div className="space-y-10">
              <div>
                <p className="text-sm text-fg-2">{S.exportHelp}</p>
                <a href="/api/me/export" className="btn mt-3" download>
                  {S.export}
                </a>
              </div>
              <div className="border-t border-accent pt-5">
                <h3 className="mb-3 font-display font-bold uppercase text-accent">{S.deleteAccount}</h3>
                <DeleteAccountForm handle={user.handle} />
              </div>
            </div>
          )}

          {tab === "sanctions" && (
            <div>
              {sanctions.length === 0 ? (
                <p className="text-fg-2">{S.noSanctions}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {sanctions.map((a) => {
                    const appeal = d.appeals.find((x) => x.actionId === a.id);
                    return (
                      <li key={a.id} className="py-4">
                        <p className="font-mono text-[0.75rem] uppercase text-accent">{a.action.replace(/_/g, " ")}</p>
                        <p className="meta">
                          {fmtDateTime(a.createdAt, locale)} · {a.rule ?? "—"} {a.reversedAt && <span className="text-ok">· reversed</span>}
                        </p>
                        <p className="mt-1 text-[0.9375rem]">
                          {t.common.reason}: {a.reason}
                        </p>
                        {appeal ? (
                          <div className="mt-2 border-l-2 border-line-strong pl-3 text-sm">
                            <p className="font-mono text-[0.6875rem] uppercase text-fg-2">
                              {S.appeal}: {appeal.status}
                            </p>
                            <p className="text-fg-2">{appeal.text}</p>
                            {appeal.response && <p className="mt-1">↳ {appeal.response}</p>}
                          </div>
                        ) : (
                          !a.reversedAt && <AppealForm actionId={a.id} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <Link href="/transparency" className="meta mt-4 inline-block underline">
                {t.footer.transparency} →
              </Link>
            </div>
          )}

          {tab === "appearance" && (
            <div className="space-y-3">
              <p className="text-sm text-fg-2">
                {t.nav.language} / {t.nav.theme}
              </p>
              <PrefSwitchers theme={theme} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

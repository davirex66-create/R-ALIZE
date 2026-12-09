"use client";

import { useActionState } from "react";
import {
  appealAction,
  changePasswordAction,
  confirmTotpAction,
  createPseudonymAction,
  deleteAccountAction,
  disableTotpAction,
  updateFeedSettingsAction,
  updatePrivacyAction,
  updateProfileAction,
} from "@/app/actions/settings";
import { Field, FormMessage, SubmitButton } from "@/components/forms/Form";
import { useI18n } from "@/components/I18nProvider";

export function ProfileForm({ user, communities }: { user: { displayName: string; bio: string; avatarUrl?: string; interests: string[] }; communities: { slug: string; label: string }[] }) {
  const { t } = useI18n();
  const [state, action] = useActionState(updateProfileAction, null);
  return (
    <form action={action} className="space-y-4">
      <Field label={t.auth.displayName} name="displayName" state={state}>
        <input id="displayName" name="displayName" defaultValue={user.displayName} className="input" maxLength={50} required />
      </Field>
      <Field label={t.settings.bio} name="bio" state={state}>
        <textarea id="bio" name="bio" defaultValue={user.bio} className="input" maxLength={500} />
      </Field>
      <Field label={`${t.settings.avatar} (${t.common.optional})`} name="avatarUrl" state={state}>
        <input id="avatarUrl" name="avatarUrl" type="url" defaultValue={user.avatarUrl ?? ""} className="input" placeholder="https://" />
      </Field>
      <fieldset>
        <legend className="field-label">{t.settings.interests}</legend>
        <div className="flex flex-wrap gap-1.5">
          {communities.map((c) => (
            <label key={c.slug} className="tag cursor-pointer has-[:checked]:border-fg has-[:checked]:bg-fg has-[:checked]:text-bg">
              <input type="checkbox" name="interests" value={c.slug} defaultChecked={user.interests.includes(c.slug)} className="sr-only" />/{c.slug}/
            </label>
          ))}
        </div>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton>{t.common.save}</SubmitButton>
    </form>
  );
}

export function FeedForm({ s }: { s: { personalization: boolean; feedOrder: string; hiddenTopics: string[]; exploreOtherPerspectives: boolean } }) {
  const { t } = useI18n();
  const [state, action] = useActionState(updateFeedSettingsAction, null);
  return (
    <form action={action} className="space-y-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" name="personalization" defaultChecked={s.personalization} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
        <span>
          <span className="font-semibold">{t.settings.personalization}</span>
          <span className="block text-sm text-fg-2">{t.settings.personalizationHelp}</span>
        </span>
      </label>
      <fieldset>
        <legend className="field-label">{t.settings.feedOrder}</legend>
        <div className="flex gap-4">
          {(["recommended", "chronological"] as const).map((o) => (
            <label key={o} className="flex items-center gap-2 text-sm">
              <input type="radio" name="feedOrder" value={o} defaultChecked={s.feedOrder === o} className="accent-[var(--accent)]" />
              {t.settings[o]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="explore" defaultChecked={s.exploreOtherPerspectives} className="h-4 w-4 accent-[var(--accent)]" />
        {t.settings.explore}
      </label>
      <Field label={t.settings.hiddenTopics} name="hiddenTopics" state={state}>
        <input id="hiddenTopics" name="hiddenTopics" defaultValue={s.hiddenTopics.join(", ")} className="input font-mono" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton>{t.common.save}</SubmitButton>
    </form>
  );
}

export function PrivacyForm({ s }: { s: { showSensitive: boolean; keepSearchHistory: boolean } }) {
  const { t } = useI18n();
  const [state, action] = useActionState(updatePrivacyAction, null);
  return (
    <form action={action} className="space-y-3">
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="showSensitive" defaultChecked={s.showSensitive} className="h-4 w-4 accent-[var(--accent)]" />
        {t.settings.showSensitive}
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="keepSearchHistory" defaultChecked={s.keepSearchHistory} className="h-4 w-4 accent-[var(--accent)]" />
        {t.settings.searchHistory}
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="clearSearches" className="h-4 w-4 accent-[var(--accent)]" />
        {t.settings.clearSearches}
      </label>
      <FormMessage state={state} />
      <SubmitButton>{t.common.save}</SubmitButton>
    </form>
  );
}

export function PseudonymForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(createPseudonymAction, null);
  return (
    <form action={action} className="grid gap-3 border border-line p-4 sm:grid-cols-2">
      <p className="text-sm text-fg-2 sm:col-span-2">{t.settings.pseudonymHelp}</p>
      <Field label={t.auth.handle} name="handle" state={state}>
        <input id="ps-handle" name="handle" className="input font-mono" pattern="[A-Za-z0-9_]{3,24}" required />
      </Field>
      <Field label={t.auth.displayName} name="displayName" state={state}>
        <input id="ps-name" name="displayName" className="input" maxLength={50} required />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t.settings.bio} name="bio" state={state}>
          <input id="ps-bio" name="bio" className="input" maxLength={300} />
        </Field>
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton>{t.settings.create}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function TotpConfirmForm({ disable = false }: { disable?: boolean }) {
  const { t } = useI18n();
  const [state, action] = useActionState(disable ? disableTotpAction : confirmTotpAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <Field label={t.auth.code} name="code" state={state}>
        <input id={disable ? "totp-off" : "totp-on"} name="code" className="input w-40 font-mono tracking-[0.3em]" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" />
      </Field>
      <SubmitButton className={disable ? "btn" : "btn btn-primary"}>{disable ? t.settings.disable2fa : t.settings.enable2fa}</SubmitButton>
      <div className="w-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(changePasswordAction, null);
  return (
    <form action={action} className="grid max-w-md gap-3">
      <Field label={t.settings.currentPassword} name="current" state={state}>
        <input id="current" name="current" type="password" className="input" autoComplete="current-password" required />
      </Field>
      <Field label={t.settings.newPassword} name="next" state={state} help={t.auth.passwordHelp}>
        <input id="next" name="next" type="password" className="input" autoComplete="new-password" minLength={10} required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton>{t.settings.changePassword}</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm({ handle }: { handle: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(deleteAccountAction, null);
  return (
    <form action={action} className="grid max-w-md gap-3">
      <p className="text-sm text-fg-2">{t.settings.deleteHelp}</p>
      <Field label={`${t.settings.deleteConfirm}: ${handle}`} name="confirm" state={state}>
        <input id="confirm" name="confirm" className="input font-mono" required autoComplete="off" />
      </Field>
      <Field label={t.auth.password} name="password" state={state}>
        <input id="del-password" name="password" type="password" className="input" required autoComplete="current-password" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="btn !border-accent !text-accent">{t.settings.deleteAccount}</SubmitButton>
    </form>
  );
}

export function AppealForm({ actionId }: { actionId: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(appealAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="actionId" value={actionId} />
      <Field label={t.settings.appealText} name="text" state={state}>
        <textarea id={`appeal-${actionId}`} name="text" className="input !min-h-20" required maxLength={3000} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-sm">{t.settings.appeal}</SubmitButton>
    </form>
  );
}

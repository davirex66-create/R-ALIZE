"use client";

import { useActionState } from "react";
import { verify2faAction } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/forms/Form";
import { useI18n } from "@/components/I18nProvider";

export function TwoFactorForm({ next }: { next: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(verify2faAction, null);
  return (
    <form action={action} className="space-y-4">
      <h1 className="font-display text-3xl font-bold tracking-tight">{t.auth.twoFactor}</h1>
      <input type="hidden" name="next" value={next} />
      <Field label={t.auth.code} name="code" state={state}>
        <input id="code" name="code" className="input font-mono tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">{t.auth.verify}</SubmitButton>
    </form>
  );
}

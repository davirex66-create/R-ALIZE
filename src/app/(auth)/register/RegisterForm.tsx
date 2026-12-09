"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { registerAction } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/forms/Form";
import { useI18n } from "@/components/I18nProvider";

export function RegisterForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(registerAction, null);
  const [ts] = useState(() => Date.now());
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="ts" value={ts} />
      {/* Campo trampa para bots: invisible y fuera del orden de tabulación */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Field label={t.auth.handle} name="handle" state={state} help={t.auth.handleHelp}>
        <input id="handle" name="handle" className="input font-mono" autoComplete="username" required pattern="[A-Za-z0-9_]{3,24}" aria-describedby="handle-error" />
      </Field>
      <Field label={t.auth.displayName} name="displayName" state={state}>
        <input id="displayName" name="displayName" className="input" maxLength={50} />
      </Field>
      <Field label={`${t.auth.email} (${t.common.optional})`} name="email" state={state} help={t.auth.emailHelp}>
        <input id="email" name="email" type="email" className="input" autoComplete="email" />
      </Field>
      <Field label={t.auth.password} name="password" state={state} help={t.auth.passwordHelp}>
        <input id="password" name="password" type="password" className="input" autoComplete="new-password" minLength={10} required />
      </Field>
      <FormMessage state={state} />
      <p className="text-[0.75rem] text-fg-3">
        {t.auth.terms}{" "}
        <Link href="/rules" className="underline">
          {t.footer.rules}
        </Link>
      </p>
      <SubmitButton className="btn btn-primary w-full">{t.auth.submitRegister}</SubmitButton>
      <p className="text-sm text-fg-2">
        {t.auth.haveAccount}{" "}
        <Link href="/login" className="underline decoration-accent underline-offset-4">
          {t.auth.submitLogin}
        </Link>
      </p>
    </form>
  );
}

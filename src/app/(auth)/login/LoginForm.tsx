"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/forms/Form";
import { useI18n } from "@/components/I18nProvider";

export function LoginForm({ next }: { next: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label={t.auth.identifier} name="identifier" state={state}>
        <input id="identifier" name="identifier" className="input" autoComplete="username" required />
      </Field>
      <Field label={t.auth.password} name="password" state={state}>
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">{t.auth.submitLogin}</SubmitButton>
      <p className="text-sm text-fg-2">
        {t.auth.noAccount}{" "}
        <Link href="/register" className="underline decoration-accent underline-offset-4">
          {t.auth.submitRegister}
        </Link>
      </p>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { proposeCommunityAction } from "@/app/actions/social";
import { Field, FormMessage, SubmitButton } from "@/components/forms/Form";
import { useI18n } from "@/components/I18nProvider";

export function ProposeCommunity() {
  const { t } = useI18n();
  const [state, action] = useActionState(proposeCommunityAction, null);
  return (
    <details className="border border-line">
      <summary className="cursor-pointer px-4 py-3 font-display font-bold uppercase">+ {t.community.create}</summary>
      <form action={action} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
        <p className="text-sm text-fg-2 sm:col-span-2">{t.community.createHelp}</p>
        <Field label={t.community.slug} name="slug" state={state}>
          <input id="slug" name="slug" className="input font-mono" pattern="[a-z0-9]{3,24}" required />
        </Field>
        <Field label={t.community.name} name="name" state={state}>
          <input id="name" name="name" className="input" maxLength={40} required />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t.community.description} name="description" state={state}>
            <textarea id="description" name="description" className="input" maxLength={400} required />
          </Field>
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <SubmitButton>{t.common.send}</SubmitButton>
          <FormMessage state={state} />
        </div>
      </form>
    </details>
  );
}

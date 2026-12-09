"use client";

import { useActionState, useEffect, useRef } from "react";
import { sendMessageAction } from "@/app/actions/social";
import { FormMessage, SubmitButton } from "@/components/forms/Form";
import { useI18n } from "@/components/I18nProvider";

export function MessageForm({ conversationId }: { conversationId: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(sendMessageAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="flex gap-2">
      <input type="hidden" name="conversationId" value={conversationId} />
      <label htmlFor="msg" className="sr-only">
        {t.messages.placeholder}
      </label>
      <textarea id="msg" name="body" className="input !min-h-11 flex-1" rows={1} placeholder={t.messages.placeholder} required maxLength={4000} />
      <SubmitButton className="btn btn-primary">{t.common.send}</SubmitButton>
      <FormMessage state={state?.ok ? null : state} />
    </form>
  );
}

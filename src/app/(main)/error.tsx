"use client";

import { useI18n } from "@/components/I18nProvider";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-[780px] px-6 py-24" role="alert">
      <p className="font-mono text-sm text-accent">ERROR</p>
      <h1 className="mt-3 font-display text-4xl font-bold uppercase">{t.common.error}</h1>
      <button type="button" className="btn mt-8" onClick={reset}>
        ↻
      </button>
    </div>
  );
}

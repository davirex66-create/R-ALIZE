"use client";

import { useTransition } from "react";
import { Moon, Sun } from "lucide-react";
import { setPreferenceAction } from "@/app/actions/settings";
import { useI18n } from "../I18nProvider";

export function PrefSwitchers({ theme }: { theme: "dark" | "light" }) {
  const { t, locale } = useI18n();
  const [pending, start] = useTransition();
  const set = (k: "locale" | "theme", v: string) =>
    start(async () => {
      if (k === "theme") document.documentElement.dataset.theme = v;
      const fd = new FormData();
      fd.set(k, v);
      await setPreferenceAction(fd);
    });
  return (
    <div className="flex items-center gap-2" aria-busy={pending}>
      <div role="group" aria-label={t.nav.language} className="flex border border-line">
        {(["es", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => set("locale", l)}
            aria-pressed={locale === l}
            className={`px-2 py-1 font-mono text-[0.6875rem] uppercase ${locale === l ? "bg-fg text-bg" : "text-fg-2 hover:text-fg"}`}
          >
            {l}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-sm btn-ghost !px-2"
        onClick={() => set("theme", theme === "dark" ? "light" : "dark")}
        aria-label={`${t.nav.theme}: ${theme === "dark" ? t.nav.light : t.nav.dark}`}
        title={`${t.nav.theme}: ${theme === "dark" ? t.nav.light : t.nav.dark}`}
      >
        {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
      </button>
    </div>
  );
}

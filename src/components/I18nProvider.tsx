"use client";

import { createContext, useContext } from "react";
import type { Dict } from "@/lib/i18n/es";

const Ctx = createContext<{ t: Dict; locale: "es" | "en" } | null>(null);

export function I18nProvider({ t, locale, children }: { t: Dict; locale: "es" | "en"; children: React.ReactNode }) {
  return <Ctx.Provider value={{ t, locale }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n fuera de I18nProvider");
  return v;
}

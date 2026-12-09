import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import es, { type Dict } from "./es";
import en from "./en";

export type Locale = "es" | "en";
export const LOCALES: Locale[] = ["es", "en"];
const DICTS: Record<Locale, Dict> = { es, en };

/** Prioridad: cookie elegida por el usuario → idioma del navegador → español. */
export const getLocale = cache(async (): Promise<Locale> => {
  const c = (await cookies()).get("rz_locale")?.value;
  if (c === "es" || c === "en") return c;
  const accept = (await headers()).get("accept-language") ?? "";
  for (const part of accept.split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (code === "es" || code === "en") return code;
  }
  return "es";
});

export const getDict = cache(async (): Promise<Dict> => DICTS[await getLocale()]);

export const getTheme = cache(async (): Promise<"dark" | "light"> => {
  const t = (await cookies()).get("rz_theme")?.value;
  return t === "light" ? "light" : "dark";
});

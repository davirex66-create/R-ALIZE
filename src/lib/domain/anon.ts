import { createHmac } from "node:crypto";

let warned = false;
function secret(): string {
  const s = process.env.ANON_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && !warned) {
    console.warn("[realize] ANON_SECRET no definido: los identificadores anónimos usan un secreto de desarrollo.");
    warned = true;
  }
  return "realize-dev-only-anon-secret-change-me";
}

/**
 * Identificador anónimo estable por hilo: el mismo usuario recibe el mismo
 * tag dentro de un hilo (para seguir la conversación) pero distinto en otros
 * hilos, de modo que no se puede correlacionar públicamente su actividad.
 * La plataforma conserva internamente el authorId para aplicar medidas contra
 * el abuso: el anonimato es público, no absoluto.
 */
export function anonTag(userId: string, scope: string): string {
  return createHmac("sha256", secret()).update(`${userId}:${scope}`).digest("hex").slice(0, 4).toUpperCase();
}

import "server-only";
import { getCurrentUser } from "./auth/session";
import { canParticipate } from "./auth/permissions";
import { getDict } from "./i18n";
import { limit, LIMITS } from "./security/rate-limit";
import type { User } from "./db/types";
import type { z } from "zod";

export type ActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Partial<Record<string, string>>;
  data?: Record<string, unknown>;
} | null;

export class ActionError extends Error {}

/** Exige un usuario activo y aplica el límite de frecuencia correspondiente. */
export async function requireParticipant(rate?: keyof typeof LIMITS): Promise<User> {
  const t = await getDict();
  const user = await getCurrentUser();
  if (!user) throw new ActionError(t.common.loginRequired);
  if (!canParticipate(user)) throw new ActionError(t.auth.suspended);
  if (rate && !(await limit(rate, user.id))) throw new ActionError(t.common.rateLimited);
  return user;
}

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = i.path.join(".") || "_";
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

/** Envuelve una acción: convierte errores esperados en estado para el formulario. */
export async function run(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message };
    // Las redirecciones de Next se propagan.
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
    console.error("[realize] action error", e);
    const t = await getDict();
    return { ok: false, error: t.common.error };
  }
}

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

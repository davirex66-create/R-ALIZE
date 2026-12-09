import "server-only";
import type { Database, NotificationType, ReputationEvent } from "../db/types";
import { newId, nowIso } from "../util";

/**
 * Operaciones de dominio que se ejecutan DENTRO de una mutación (reciben la
 * base de datos ya abierta). Así cada acción del usuario es atómica.
 */

export function notify(d: Database, userId: string, type: NotificationType, text: string, href: string) {
  d.notifications.push({ id: newId(), userId, type, text: text.slice(0, 280), href, read: false, createdAt: nowIso() });
}

const DAILY_CAPS: Partial<Record<ReputationEvent["reason"], number>> = {
  quality_reaction: 10,
  source_added: 15,
  investigation_update: 6,
  context_added: 6,
};

/**
 * Añade un evento de reputación respetando límites diarios por motivo, para
 * que CREDIBILITY no se pueda inflar con volumen.
 */
export function addReputation(d: Database, userId: string, delta: number, reason: ReputationEvent["reason"], refId?: string): boolean {
  const cap = DAILY_CAPS[reason];
  if (cap !== undefined) {
    const dayAgo = Date.now() - 86_400_000;
    const today = d.reputationEvents.filter((e) => e.userId === userId && e.reason === reason && Date.parse(e.createdAt) > dayAgo);
    if (today.reduce((a, e) => a + Math.abs(e.delta), 0) >= cap) return false;
  }
  d.reputationEvents.push({ id: newId(), userId, delta, reason, refId, createdAt: nowIso() });
  return true;
}

export function removeReputationByRef(d: Database, refId: string) {
  d.reputationEvents = d.reputationEvents.filter((e) => e.refId !== refId);
}

/** Notifica a los usuarios mencionados con @handle (máx. 5 por texto). */
export function notifyMentions(d: Database, text: string, actorLabel: string, href: string, excludeIds: string[]) {
  const handles = [...new Set([...text.matchAll(/(?:^|\s)@([a-zA-Z0-9_]{3,24})/g)].map((m) => m[1].toLowerCase()))].slice(0, 5);
  for (const h of handles) {
    const u = d.users.find((x) => x.handle.toLowerCase() === h && x.status !== "deleted");
    if (u && !excludeIds.includes(u.id)) notify(d, u.id, "mention", `${actorLabel} te ha mencionado.`, href);
  }
}

export function audit(d: Database, actorId: string, action: string, details: string) {
  d.audit.push({ id: newId(), actorId, action, details: details.slice(0, 500), createdAt: nowIso() });
}

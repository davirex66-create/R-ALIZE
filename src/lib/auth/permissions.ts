import type { Comment, Post, Role, User } from "../db/types";

/** Control de acceso basado en roles. Centralizado para que las reglas sean auditables. */
const RANK: Record<Role, number> = { user: 0, editor: 1, moderator: 2, admin: 3 };

export const hasRole = (u: User | null | undefined, min: Role) => !!u && RANK[u.role] >= RANK[min] && u.status === "active";

export const isModerator = (u: User | null | undefined) => !!u && (u.role === "moderator" || u.role === "admin") && u.status === "active";
export const isEditor = (u: User | null | undefined) => !!u && (u.role === "editor" || u.role === "admin") && u.status === "active";
export const isAdmin = (u: User | null | undefined) => !!u && u.role === "admin" && u.status === "active";

/** Puede participar (publicar, comentar, reaccionar). Los suspendidos solo leen. */
export const canParticipate = (u: User | null | undefined): u is User => !!u && u.status === "active";

/**
 * Solo el autor edita su contenido. Los moderadores NUNCA editan el texto de
 * otra persona: pueden añadir contexto, marcar como sensible, ocultar o cerrar,
 * y cada acción queda registrada con su motivo.
 */
export const canEditPost = (u: User | null | undefined, p: Post) => canParticipate(u) && u.id === p.authorId;
export const canEditComment = (u: User | null | undefined, c: Comment) => canParticipate(u) && u.id === c.authorId && c.status === "visible";

/** Puede ver una publicación no pública (borrador, programada u oculta). */
export function canViewPost(u: User | null | undefined, p: Post): boolean {
  if (p.status === "published" && Date.parse(p.publishAt) <= Date.now()) return true;
  if (!u) return false;
  if (u.id === p.authorId) return p.status !== "removed";
  return isModerator(u) && (p.status === "hidden" || p.status === "removed");
}

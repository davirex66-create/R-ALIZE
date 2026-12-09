"use server";

import { revalidatePath } from "next/cache";
import { ActionError, run, str, type ActionState } from "@/lib/actions";
import { isAdmin, isEditor, isModerator } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { db, mutate } from "@/lib/db/store";
import type { ModerationAction, ModerationActionType, Role, User } from "@/lib/db/types";
import { addReputation, audit, notify } from "@/lib/domain/services";
import { cleanText } from "@/lib/security/sanitize";
import { newId, nowIso } from "@/lib/util";

async function requireRole(check: (u: User) => boolean): Promise<User> {
  const u = await getCurrentUser();
  if (!u || !check(u)) throw new ActionError("No tienes permisos para esta acción.");
  return u;
}

const MOD_ACTIONS: ModerationActionType[] = [
  "dismiss_report",
  "add_context",
  "mark_sensitive",
  "hide_post",
  "restore_post",
  "hide_comment",
  "restore_comment",
  "lock_post",
  "unlock_post",
  "suspend_user",
  "unsuspend_user",
];

/**
 * Acción de moderación. Principios aplicados:
 * - Motivo público obligatorio y norma citada.
 * - Los moderadores NO pueden editar el texto de otra persona.
 * - Nadie modera su propio contenido (conflicto de interés).
 * - Todo queda en el registro público y el afectado puede apelar.
 */
export async function moderateAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const actor = await requireRole(isModerator);
    const action = str(fd, "action") as ModerationActionType;
    if (!MOD_ACTIONS.includes(action)) throw new ActionError("Acción no válida.");
    const reason = cleanText(str(fd, "reason"), 1000);
    if (reason.length < 10) return { ok: false, fieldErrors: { reason: "El motivo público es obligatorio (mín. 10 caracteres)." } };
    const rule = cleanText(str(fd, "rule"), 200) || undefined;
    const reportId = str(fd, "reportId") || undefined;
    const d = db();
    const report = reportId ? d.reports.find((r) => r.id === reportId) : undefined;

    let targetType: ModerationAction["targetType"] = "post";
    let targetId = str(fd, "targetId") || report?.targetId || "";
    let affectedUserId: string | undefined;
    let slug: string | undefined;

    if (action.endsWith("_post") || action === "add_context" || action === "mark_sensitive") {
      const p = d.posts.find((x) => x.id === targetId);
      if (!p) throw new ActionError("Publicación no encontrada.");
      affectedUserId = p.authorId;
      slug = p.slug;
    } else if (action.endsWith("_comment")) {
      targetType = "comment";
      const c = d.comments.find((x) => x.id === targetId);
      if (!c) throw new ActionError("Comentario no encontrado.");
      affectedUserId = c.authorId;
      slug = d.posts.find((p) => p.id === c.postId)?.slug;
    } else if (action.endsWith("_user")) {
      targetType = "user";
      const u = d.users.find((x) => x.id === targetId || x.handle === targetId);
      if (!u) throw new ActionError("Usuario no encontrado.");
      if (u.role === "admin" && !isAdmin(actor)) throw new ActionError("No puedes sancionar a un administrador.");
      targetId = u.id;
      affectedUserId = u.id;
    } else if (action === "dismiss_report") {
      if (!report) throw new ActionError("Reporte no encontrado.");
      targetType = "report";
      targetId = report.id;
    }
    if (affectedUserId === actor.id) throw new ActionError("No puedes moderar tu propio contenido (conflicto de interés).");

    const id = newId();
    const now = nowIso();
    await mutate((d) => {
      const post = d.posts.find((x) => x.id === targetId);
      const comment = d.comments.find((x) => x.id === targetId);
      const user = d.users.find((x) => x.id === targetId);
      switch (action) {
        case "add_context":
          post!.contextNote = { text: cleanText(str(fd, "contextText") || reason, 1000), actionId: id, createdAt: now };
          break;
        case "mark_sensitive":
          post!.sensitive = cleanText(str(fd, "contextText") || reason, 200);
          break;
        case "hide_post":
          post!.status = "hidden";
          post!.hiddenReason = reason;
          break;
        case "restore_post":
          post!.status = "published";
          post!.hiddenReason = undefined;
          break;
        case "hide_comment":
          comment!.status = "hidden";
          comment!.hiddenReason = reason;
          break;
        case "restore_comment":
          comment!.status = "visible";
          comment!.hiddenReason = undefined;
          break;
        case "lock_post":
          post!.locked = true;
          break;
        case "unlock_post":
          post!.locked = false;
          break;
        case "suspend_user": {
          const days = Math.min(365, Math.max(1, Number(str(fd, "days")) || 7));
          user!.status = "suspended";
          user!.suspendedUntil = new Date(Date.now() + days * 86_400_000).toISOString();
          break;
        }
        case "unsuspend_user":
          user!.status = "active";
          user!.suspendedUntil = undefined;
          break;
      }
      d.moderationActions.push({ id, actorId: actor.id, actorRole: actor.role, action, targetType, targetId, affectedUserId, reason, rule, reportId, createdAt: now });
      if (["hide_post", "hide_comment", "suspend_user"].includes(action) && affectedUserId) addReputation(d, affectedUserId, -10, "sanction_upheld", id);
      if (report) {
        report.status = action === "dismiss_report" ? "dismissed" : "resolved";
        report.resolution = reason;
        report.resolvedBy = actor.id;
        report.resolvedAt = now;
      }
      // Resolver también otros reportes abiertos sobre el mismo objetivo.
      if (action !== "dismiss_report")
        for (const r of d.reports.filter((r) => r.targetId === targetId && r.status === "open")) {
          r.status = "resolved";
          r.resolution = reason;
          r.resolvedBy = actor.id;
          r.resolvedAt = now;
        }
      if (affectedUserId && !["restore_post", "restore_comment", "unlock_post", "unsuspend_user"].includes(action))
        notify(d, affectedUserId, "moderation", `Decisión de moderación sobre tu contenido: ${reason.slice(0, 160)}. Puedes apelar.`, "/settings?tab=sanctions");
      audit(d, actor.id, `moderation:${action}`, `${targetType}:${targetId} — ${reason}`);
    });
    if (slug) revalidatePath(`/p/${slug}`);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Acción registrada." };
  });
}

/** Revisión humana de apelaciones, por una persona distinta de quien decidió. */
export async function resolveAppealAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const reviewer = await requireRole(isModerator);
    const appeal = db().appeals.find((a) => a.id === str(fd, "appealId") && a.status === "open");
    if (!appeal) throw new ActionError("Apelación no encontrada.");
    const action = db().moderationActions.find((a) => a.id === appeal.actionId)!;
    if (action.actorId === reviewer.id) throw new ActionError("La apelación debe revisarla una persona distinta de quien tomó la decisión.");
    const decision = str(fd, "decision") === "reversed" ? "reversed" : "upheld";
    const response = cleanText(str(fd, "response"), 1000);
    if (response.length < 10) return { ok: false, fieldErrors: { response: "Explica la decisión (mín. 10 caracteres)." } };
    await mutate((d) => {
      appeal.status = decision;
      appeal.reviewerId = reviewer.id;
      appeal.response = response;
      appeal.resolvedAt = nowIso();
      if (decision === "reversed") {
        action.reversedAt = nowIso();
        const post = d.posts.find((p) => p.id === action.targetId);
        const comment = d.comments.find((c) => c.id === action.targetId);
        const user = d.users.find((u) => u.id === action.targetId);
        if (action.action === "add_context" && post?.contextNote?.actionId === action.id) post.contextNote = undefined;
        if (action.action === "mark_sensitive" && post) post.sensitive = undefined;
        if (action.action === "hide_post" && post) (post.status = "published"), (post.hiddenReason = undefined);
        if (action.action === "hide_comment" && comment) (comment.status = "visible"), (comment.hiddenReason = undefined);
        if (action.action === "lock_post" && post) post.locked = false;
        if (action.action === "suspend_user" && user) (user.status = "active"), (user.suspendedUntil = undefined);
        d.reputationEvents = d.reputationEvents.filter((e) => !(e.reason === "sanction_upheld" && e.refId === action.id));
      }
      notify(d, appeal.userId, "appeal", `Tu apelación ha sido ${decision === "reversed" ? "aceptada: la decisión se revierte" : "rechazada: la decisión se mantiene"}. ${response.slice(0, 140)}`, "/settings?tab=sanctions");
      audit(d, reviewer.id, `appeal:${decision}`, `appeal:${appeal.id} action:${action.id}`);
    });
    revalidatePath("/", "layout");
    return { ok: true, message: "Apelación resuelta." };
  });
}

export async function changeRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const admin = await requireRole(isAdmin);
    const target = db().users.find((u) => u.id === str(fd, "userId"));
    const role = str(fd, "role") as Role;
    if (!target || !["user", "editor", "moderator", "admin"].includes(role)) throw new ActionError("Datos no válidos.");
    if (target.id === admin.id) throw new ActionError("No puedes cambiar tu propio rol.");
    const reason = cleanText(str(fd, "reason"), 500) || "Cambio de rol";
    await mutate((d) => {
      const prev = target.role;
      target.role = role;
      d.moderationActions.push({ id: newId(), actorId: admin.id, actorRole: admin.role, action: "change_role", targetType: "user", targetId: target.id, reason: `${prev} → ${role}. ${reason}`, createdAt: nowIso() });
      audit(d, admin.id, "role:change", `${target.handle}: ${prev} → ${role}`);
    });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Rol actualizado." };
  });
}

export async function communityDecisionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const mod = await requireRole(isModerator);
    const c = db().communities.find((x) => x.id === str(fd, "communityId") && x.status === "pending");
    if (!c) throw new ActionError("Comunidad no encontrada.");
    const approve = str(fd, "decision") === "approve";
    const reason = cleanText(str(fd, "reason"), 500);
    if (reason.length < 10) return { ok: false, fieldErrors: { reason: "Motivo obligatorio (mín. 10 caracteres)." } };
    await mutate((d) => {
      c.status = approve ? "active" : "rejected";
      d.moderationActions.push({ id: newId(), actorId: mod.id, actorRole: mod.role, action: approve ? "approve_community" : "reject_community", targetType: "community", targetId: c.id, affectedUserId: c.createdBy, reason, createdAt: nowIso() });
      if (approve && c.createdBy) d.communityMembers.push({ communityId: c.id, userId: c.createdBy, role: "moderator", joinedAt: nowIso() });
      if (c.createdBy) notify(d, c.createdBy, "moderation", `Tu propuesta /${c.slug}/ ha sido ${approve ? "aprobada" : "rechazada"}: ${reason}`, approve ? `/c/${c.slug}` : "/settings?tab=sanctions");
      audit(d, mod.id, `community:${approve ? "approve" : "reject"}`, c.slug);
    });
    revalidatePath("/c");
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Decisión registrada." };
  });
}

export async function updateRulesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const mod = await requireRole(isModerator);
    const c = db().communities.find((x) => x.id === str(fd, "communityId"));
    if (!c) throw new ActionError("Comunidad no encontrada.");
    const rules = str(fd, "rules").split("\n").map((r) => cleanText(r, 300)).filter(Boolean).slice(0, 20);
    if (rules.length === 0) return { ok: false, fieldErrors: { rules: "Al menos una norma." } };
    await mutate((d) => {
      c.rules = rules;
      audit(d, mod.id, "community:rules", `${c.slug}: ${rules.length} normas`);
    });
    revalidatePath(`/c/${c.slug}`);
    return { ok: true, message: "Normas actualizadas." };
  });
}

export async function editorialAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const editor = await requireRole(isEditor);
    const op = str(fd, "op");
    await mutate((d) => {
      if (op === "bigpicture") {
        const p = d.posts.find((x) => x.id === str(fd, "postId"));
        if (!p) throw new ActionError("Publicación no encontrada.");
        for (const x of d.posts) x.featured = x.id === p.id;
        d.site.bigPictureId = p.id;
        d.moderationActions.push({ id: newId(), actorId: editor.id, actorRole: editor.role, action: "feature_post", targetType: "post", targetId: p.id, reason: "Seleccionado como THE BIG PICTURE", createdAt: nowIso() });
        audit(d, editor.id, "editorial:bigpicture", p.slug);
      } else if (op === "daily") {
        const es = cleanText(str(fd, "es"), 300);
        const en = cleanText(str(fd, "en"), 300);
        if (es.length < 10) throw new ActionError("Pregunta demasiado corta.");
        d.site.dailyQuestion = { es, en: en || es };
        audit(d, editor.id, "editorial:daily", es);
      } else if (op === "announce") {
        if (!isAdmin(editor)) throw new ActionError("Solo administración puede publicar avisos.");
        const text = cleanText(str(fd, "text"), 300);
        if (text.length < 5) throw new ActionError("Aviso demasiado corto.");
        for (const a of d.announcements) a.active = false;
        d.announcements.push({ id: newId(), text, active: true, createdAt: nowIso() });
        audit(d, editor.id, "site:announcement", text);
      } else if (op === "clearAnnounce") {
        if (!isAdmin(editor)) throw new ActionError("Solo administración.");
        for (const a of d.announcements) a.active = false;
        audit(d, editor.id, "site:announcement-clear", "");
      } else throw new ActionError("Operación no válida.");
    });
    revalidatePath("/", "layout");
    return { ok: true, message: "Guardado." };
  });
}

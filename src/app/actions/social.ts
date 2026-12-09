"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, fieldErrors, requireParticipant, run, str, type ActionState } from "@/lib/actions";
import { canEditComment } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { db, mutate } from "@/lib/db/store";
import { COMMENT_KINDS, REACTION_TYPES, REPORT_REASONS, SOURCE_TYPES, type Comment, type ReactionType } from "@/lib/db/types";
import { addReputation, notify, notifyMentions, removeReputationByRef } from "@/lib/domain/services";
import { authorOfComment, isPublic } from "@/lib/domain/view";
import { getDict } from "@/lib/i18n";
import { cleanText, safeUrl } from "@/lib/security/sanitize";
import { htmlToText, newId, nowIso } from "@/lib/util";

const norm = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

function publicPost(postId: string) {
  const p = db().posts.find((x) => x.id === postId);
  return p && isPublic(p) ? p : undefined;
}

// ── Comentarios ────────────────────────────────────────────────
export async function addCommentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    const user = await requireParticipant("comment");
    const post = publicPost(str(fd, "postId"));
    if (!post) throw new ActionError(t.common.notFound);
    if (post.locked) throw new ActionError(t.common.locked);
    const schema = z.object({
      body: z.string().trim().min(2, "Demasiado corto").max(5000),
      kind: z.enum(COMMENT_KINDS as [string, ...string[]]),
      stance: z.enum(["for", "against", "alternative", ""]).optional(),
      identityMode: z.enum(["profile", "pseudonym", "anonymous"]),
    });
    const parsed = schema.safeParse({ body: cleanText(str(fd, "body"), 5000), kind: str(fd, "kind") || "opinion", stance: str(fd, "stance"), identityMode: str(fd, "identityMode") || "profile" });
    if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
    const v = parsed.data;
    const parentId = str(fd, "parentId") || undefined;
    const d = db();
    const parent = parentId ? d.comments.find((c) => c.id === parentId && c.postId === post.id) : undefined;
    if (parentId && !parent) throw new ActionError(t.common.notFound);
    let pseudonymId: string | undefined;
    if (v.identityMode === "pseudonym") {
      pseudonymId = d.pseudonyms.find((p) => p.id === str(fd, "pseudonymId") && p.ownerId === user.id)?.id;
      if (!pseudonymId) return { ok: false, fieldErrors: { identityMode: t.identity.noPseudonyms } };
    }
    const quote = cleanText(str(fd, "quote"), 500) || undefined;
    if (quote && !norm(htmlToText(post.body)).includes(norm(quote))) return { ok: false, fieldErrors: { quote: "El fragmento citado no aparece en la publicación." } };

    const comment: Comment = {
      id: newId(),
      postId: post.id,
      parentId: parent?.id,
      authorId: user.id,
      identityMode: v.identityMode as Comment["identityMode"],
      pseudonymId,
      body: v.body,
      kind: v.kind as Comment["kind"],
      stance: v.stance ? (v.stance as Comment["stance"]) : undefined,
      quote,
      sourceUrl: safeUrl(str(fd, "sourceUrl")),
      edits: [],
      status: "visible",
      createdAt: nowIso(),
      updatedAt: nowIso(),
      isDemo: false,
    };
    await mutate((d) => {
      d.comments.push(comment);
      const label = authorOfComment(comment, post);
      const actor = label.mode === "anonymous" ? `Anonymous #${label.tag}` : label.name;
      const href = `/p/${post.slug}#c-${comment.id}`;
      const notified = new Set([user.id]);
      if (parent && !notified.has(parent.authorId)) {
        notify(d, parent.authorId, "reply", `${actor} ha respondido a tu comentario.`, href);
        notified.add(parent.authorId);
      }
      if (!notified.has(post.authorId)) {
        notify(d, post.authorId, "reply", `${actor} ha comentado en «${post.title.slice(0, 60)}».`, href);
        notified.add(post.authorId);
      }
      notifyMentions(d, comment.body, actor, href, [...notified]);
      if (comment.kind === "evidence" && comment.sourceUrl) addReputation(d, user.id, 1, "context_added", comment.id);
    });
    revalidatePath(`/p/${post.slug}`);
    return { ok: true };
  });
}

export async function editCommentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await requireParticipant("comment");
    const c = db().comments.find((x) => x.id === str(fd, "commentId"));
    if (!c || !canEditComment(user, c)) throw new ActionError((await getDict()).admin.noAccess);
    const body = cleanText(str(fd, "body"), 5000);
    if (body.length < 2) return { ok: false, fieldErrors: { body: "Demasiado corto" } };
    if (body === c.body) return { ok: true };
    await mutate(() => {
      // El historial de ediciones es público: no se pueden reescribir comentarios en silencio.
      c.edits.push({ body: c.body, at: c.updatedAt });
      c.body = body;
      c.updatedAt = nowIso();
    });
    const post = db().posts.find((p) => p.id === c.postId);
    if (post) revalidatePath(`/p/${post.slug}`);
    return { ok: true };
  });
}

export async function deleteCommentAction(fd: FormData) {
  const user = await requireParticipant();
  const c = db().comments.find((x) => x.id === str(fd, "commentId"));
  if (!c || !canEditComment(user, c)) return;
  await mutate((d) => {
    c.status = "deleted";
    c.body = "";
    c.edits = [];
    c.quote = undefined;
    c.sourceUrl = undefined;
    d.reactions = d.reactions.filter((r) => r.targetId !== c.id);
  });
  const post = db().posts.find((p) => p.id === c.postId);
  if (post) revalidatePath(`/p/${post.slug}`);
}

// ── Reacciones ─────────────────────────────────────────────────
export async function toggleReactionAction(fd: FormData): Promise<{ ok: boolean; error?: string; active?: boolean }> {
  let user;
  try {
    user = await requireParticipant("reaction");
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const type = str(fd, "type") as ReactionType;
  const targetType = str(fd, "targetType") === "comment" ? "comment" : "post";
  const targetId = str(fd, "targetId");
  if (!REACTION_TYPES.includes(type)) return { ok: false };
  const d = db();
  const target = targetType === "post" ? publicPost(targetId) : d.comments.find((c) => c.id === targetId && c.status === "visible");
  if (!target) return { ok: false };
  const ownerId = target.authorId;
  if (ownerId === user.id) return { ok: false, error: "No puedes valorar tu propio contenido." };
  let active = false;
  await mutate((d) => {
    const existing = d.reactions.find((r) => r.targetId === targetId && r.userId === user.id && r.type === type);
    if (existing) {
      d.reactions = d.reactions.filter((r) => r !== existing);
      removeReputationByRef(d, existing.id);
    } else {
      const id = newId();
      d.reactions.push({ id, targetType, targetId, userId: user.id, type, createdAt: nowIso() });
      active = true;
      // Solo las valoraciones de calidad suman credibilidad, con límite diario y
      // únicamente si proceden de cuentas con más de 24 h (contra cuentas títere).
      const mature = Date.now() - Date.parse(user.createdAt) > 86_400_000;
      if (mature && (type === "well_argued" || type === "informative" || type === "adds_context")) addReputation(d, ownerId, 1, "quality_reaction", id);
    }
  });
  const slug = targetType === "post" ? (target as { slug: string }).slug : d.posts.find((p) => p.id === (target as Comment).postId)?.slug;
  if (slug) revalidatePath(`/p/${slug}`);
  return { ok: true, active };
}

// ── Guardados y seguimientos ───────────────────────────────────
export async function toggleBookmarkAction(fd: FormData): Promise<{ ok: boolean; saved?: boolean; error?: string }> {
  let user;
  try {
    user = await requireParticipant("reaction");
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const targetId = str(fd, "targetId");
  const targetType = str(fd, "targetType") === "comment" ? "comment" : "post";
  let saved = false;
  await mutate((d) => {
    const i = d.bookmarks.findIndex((b) => b.userId === user.id && b.targetId === targetId);
    if (i >= 0) d.bookmarks.splice(i, 1);
    else {
      d.bookmarks.push({ userId: user.id, targetType, targetId, createdAt: nowIso() });
      saved = true;
    }
  });
  revalidatePath("/saved");
  return { ok: true, saved };
}

export async function toggleFollowAction(fd: FormData) {
  const user = await requireParticipant("reaction");
  const target = db().users.find((u) => u.handle === str(fd, "handle") && u.status !== "deleted");
  if (!target || target.id === user.id) return;
  await mutate((d) => {
    const i = d.follows.findIndex((f) => f.followerId === user.id && f.followeeId === target.id);
    if (i >= 0) d.follows.splice(i, 1);
    else {
      d.follows.push({ followerId: user.id, followeeId: target.id, createdAt: nowIso() });
      notify(d, target.id, "follow", `${user.displayName} (@${user.handle}) ha empezado a seguirte.`, `/u/${user.handle}`);
    }
  });
  revalidatePath(`/u/${target.handle}`);
}

// ── Evidencias y afirmaciones ──────────────────────────────────
export async function addSourceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    const user = await requireParticipant("source");
    const post = publicPost(str(fd, "postId"));
    if (!post) throw new ActionError(t.common.notFound);
    const schema = z.object({
      url: z.union([z.literal(""), z.string().url("URL no válida")]),
      title: z.string().trim().min(2, "Obligatorio").max(300),
      author: z.string().trim().max(200),
      date: z.string().trim().max(40),
      type: z.enum(SOURCE_TYPES as [string, ...string[]]),
      relevance: z.string().trim().min(10, "Explica brevemente su relevancia (mín. 10 caracteres)").max(1000),
      claim: z.string().trim().min(5, "Indica la afirmación concreta").max(500),
      stance: z.enum(["supports", "challenges", "context"]),
    });
    const raw = Object.fromEntries(["url", "title", "author", "date", "type", "relevance", "claim", "stance"].map((k) => [k, cleanText(str(fd, k), 1000)]));
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
    const v = parsed.data;
    const url = v.url ? safeUrl(v.url) : undefined;
    if (url && db().sources.some((s) => s.postId === post.id && s.url === url)) return { ok: false, fieldErrors: { url: "Esa fuente ya está añadida." } };
    await mutate((d) => {
      const id = newId();
      d.sources.push({ id, postId: post.id, addedBy: user.id, url, title: v.title, author: v.author || undefined, date: v.date || undefined, type: v.type as never, relevance: v.relevance, claim: v.claim, stance: v.stance, createdAt: nowIso(), isDemo: false });
      addReputation(d, user.id, 3, "source_added", id);
      if (post.authorId !== user.id) notify(d, post.authorId, "source", `Se ha aportado una fuente a «${post.title.slice(0, 60)}».`, `/p/${post.slug}#sources`);
    });
    revalidatePath(`/p/${post.slug}`);
    return { ok: true, message: "ok" };
  });
}

export async function addClaimAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    const user = await requireParticipant("source");
    const post = publicPost(str(fd, "postId"));
    if (!post) throw new ActionError(t.common.notFound);
    const quote = cleanText(str(fd, "quote"), 500);
    const question = cleanText(str(fd, "question"), 1000);
    if (quote.length < 8 || !norm(htmlToText(post.body)).includes(norm(quote))) return { ok: false, fieldErrors: { quote: "Copia un fragmento exacto del texto (mín. 8 caracteres)." } };
    if (question.length < 10) return { ok: false, fieldErrors: { question: "Explica tu duda (mín. 10 caracteres)." } };
    await mutate((d) => {
      d.claims.push({ id: newId(), postId: post.id, raisedBy: user.id, quote, question, status: "open", createdAt: nowIso() });
      if (post.authorId !== user.id) notify(d, post.authorId, "claim", `Se ha cuestionado una afirmación de «${post.title.slice(0, 60)}».`, `/p/${post.slug}#other-side`);
    });
    revalidatePath(`/p/${post.slug}`);
    return { ok: true };
  });
}

/** El autor marca una afirmación cuestionada como respondida (con un comentario o corrección). */
export async function resolveClaimAction(fd: FormData) {
  const user = await requireParticipant();
  const claim = db().claims.find((c) => c.id === str(fd, "claimId"));
  const post = claim && db().posts.find((p) => p.id === claim.postId);
  if (!claim || !post || post.authorId !== user.id) return;
  await mutate((d) => {
    claim.status = "addressed";
    addReputation(d, user.id, 2, "claim_addressed", claim.id);
  });
  revalidatePath(`/p/${post.slug}`);
}

// ── Reportes ───────────────────────────────────────────────────
export async function reportAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    const user = await requireParticipant("report");
    const targetType = str(fd, "targetType") as "post" | "comment" | "user";
    const targetId = str(fd, "targetId");
    const reason = str(fd, "reason");
    if (!["post", "comment", "user"].includes(targetType) || !REPORT_REASONS.includes(reason as never)) return { ok: false, fieldErrors: { reason: t.report.reason } };
    const d = db();
    const exists = targetType === "post" ? d.posts.some((p) => p.id === targetId) : targetType === "comment" ? d.comments.some((c) => c.id === targetId) : d.users.some((u) => u.id === targetId || u.handle === targetId);
    if (!exists) throw new ActionError(t.common.notFound);
    if (d.reports.some((r) => r.reporterId === user.id && r.targetId === targetId && r.status === "open")) return { ok: true, message: t.report.thanks };
    await mutate((d) => {
      d.reports.push({ id: newId(), targetType, targetId, reporterId: user.id, reason: reason as never, details: cleanText(str(fd, "details"), 1000), status: "open", createdAt: nowIso() });
    });
    return { ok: true, message: t.report.thanks };
  });
}

// ── Comunidades ────────────────────────────────────────────────
export async function toggleMembershipAction(fd: FormData) {
  const user = await requireParticipant("reaction");
  const c = db().communities.find((x) => x.slug === str(fd, "slug") && x.status === "active");
  if (!c) return;
  await mutate((d) => {
    const i = d.communityMembers.findIndex((m) => m.communityId === c.id && m.userId === user.id);
    if (i >= 0) {
      if (d.communityMembers[i].role === "member") d.communityMembers.splice(i, 1);
    } else d.communityMembers.push({ communityId: c.id, userId: user.id, role: "member", joinedAt: nowIso() });
  });
  revalidatePath(`/c/${c.slug}`);
}

export async function proposeCommunityAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await requireParticipant("post");
    const schema = z.object({
      slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]{3,24}$/, "3–24 letras minúsculas o números"),
      name: z.string().trim().min(3).max(40),
      description: z.string().trim().min(20, "Mínimo 20 caracteres").max(400),
    });
    const parsed = schema.safeParse({ slug: str(fd, "slug"), name: str(fd, "name"), description: str(fd, "description") });
    if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
    const v = parsed.data;
    if (db().communities.some((c) => c.slug === v.slug)) return { ok: false, fieldErrors: { slug: "Ya existe" } };
    const base = db().communities.find((c) => c.slug === "random")!.rules;
    await mutate((d) => {
      const desc = cleanText(v.description, 400);
      d.communities.push({ id: newId(), slug: v.slug, name: cleanText(v.name, 40), description: { es: desc, en: desc }, rules: base, createdBy: user.id, status: "pending", createdAt: nowIso(), isDemo: false });
    });
    revalidatePath("/c");
    return { ok: true, message: (await getDict()).community.pending };
  });
}

// ── Mensajes privados ──────────────────────────────────────────
export async function startConversationAction(fd: FormData) {
  const user = await requireParticipant("message");
  const other = db().users.find((u) => u.handle.toLowerCase() === str(fd, "handle").trim().replace(/^@/, "").toLowerCase() && u.status === "active");
  if (!other || other.id === user.id) redirect("/messages?error=user");
  let id = db().conversations.find((c) => c.participantIds.length === 2 && c.participantIds.includes(user.id) && c.participantIds.includes(other.id))?.id;
  if (!id) {
    id = newId();
    const cid = id;
    await mutate((d) => {
      d.conversations.push({ id: cid, participantIds: [user.id, other.id], createdAt: nowIso(), updatedAt: nowIso() });
    });
  }
  redirect(`/messages/${id}`);
}

export async function sendMessageAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await requireParticipant("message");
    const conv = db().conversations.find((c) => c.id === str(fd, "conversationId"));
    if (!conv || !conv.participantIds.includes(user.id)) throw new ActionError((await getDict()).admin.noAccess);
    const body = cleanText(str(fd, "body"), 4000);
    if (!body) return { ok: false };
    await mutate((d) => {
      d.messages.push({ id: newId(), conversationId: conv.id, senderId: user.id, body, createdAt: nowIso(), readBy: [user.id] });
      conv.updatedAt = nowIso();
      for (const p of conv.participantIds) if (p !== user.id) notify(d, p, "message", `Nuevo mensaje de @${user.handle}.`, `/messages/${conv.id}`);
    });
    revalidatePath(`/messages/${conv.id}`);
    return { ok: true };
  });
}

export async function markNotificationsReadAction() {
  const user = await getCurrentUser();
  if (!user) return;
  await mutate((d) => {
    for (const n of d.notifications) if (n.userId === user.id) n.read = true;
  });
  revalidatePath("/notifications");
}

/** Señal implícita de lectura: solo se registra con la personalización activada. */
export async function recordReadAction(postId: string) {
  const user = await getCurrentUser();
  if (!user) return;
  const s = db().settings.find((x) => x.userId === user.id);
  const post = db().posts.find((p) => p.id === postId);
  if (!s || !s.personalization || !post) return;
  const slug = db().communities.find((c) => c.id === post.communityId)?.slug;
  if (!slug) return;
  await mutate(() => {
    s.affinity[slug] = Math.min(10, (s.affinity[slug] ?? 0) + 0.5);
  });
}

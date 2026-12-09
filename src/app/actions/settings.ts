"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, fieldErrors, requireParticipant, run, str, type ActionState } from "@/lib/actions";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { destroyOtherSessions, destroySession, getCurrentUser } from "@/lib/auth/session";
import { generateTotpSecret, verifyTotp } from "@/lib/auth/totp";
import { db, mutate } from "@/lib/db/store";
import { getDict } from "@/lib/i18n";
import { cleanText, safeUrl } from "@/lib/security/sanitize";
import { newId, nowIso } from "@/lib/util";

const COOKIE_OPTS = { path: "/", maxAge: 365 * 86_400, sameSite: "lax" as const, httpOnly: false };

async function currentOrThrow() {
  const user = await getCurrentUser();
  if (!user) throw new ActionError((await getDict()).common.loginRequired);
  return user;
}

export async function setPreferenceAction(fd: FormData) {
  const jar = await cookies();
  const locale = str(fd, "locale");
  const theme = str(fd, "theme");
  if (locale === "es" || locale === "en") jar.set("rz_locale", locale, COOKIE_OPTS);
  if (theme === "dark" || theme === "light") jar.set("rz_theme", theme, COOKIE_OPTS);
  const user = await getCurrentUser();
  if (user) {
    await mutate((d) => {
      const s = d.settings.find((x) => x.userId === user.id);
      if (!s) return;
      if (locale === "es" || locale === "en") s.locale = locale;
      if (theme === "dark" || theme === "light") s.theme = theme;
    });
  }
  revalidatePath("/", "layout");
}

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    const schema = z.object({
      displayName: z.string().trim().min(1).max(50),
      bio: z.string().trim().max(500),
      avatarUrl: z.union([z.literal(""), z.string().url().startsWith("https://", "Solo https")]),
    });
    const parsed = schema.safeParse({ displayName: str(fd, "displayName"), bio: str(fd, "bio"), avatarUrl: str(fd, "avatarUrl").trim() });
    if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
    const slugs = new Set(db().communities.map((c) => c.slug));
    const interests = fd.getAll("interests").map(String).filter((s) => slugs.has(s)).slice(0, 21);
    await mutate((d) => {
      const u = d.users.find((x) => x.id === user.id)!;
      u.displayName = cleanText(parsed.data.displayName, 50);
      u.bio = cleanText(parsed.data.bio, 500);
      u.avatarUrl = safeUrl(parsed.data.avatarUrl) || undefined;
      u.interests = interests;
      u.updatedAt = nowIso();
      const s = d.settings.find((x) => x.userId === user.id);
      if (s) s.interests = interests;
    });
    revalidatePath("/", "layout");
    return { ok: true, message: (await getDict()).settings.saved };
  });
}

export async function updateFeedSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    await mutate((d) => {
      const s = d.settings.find((x) => x.userId === user.id)!;
      s.personalization = fd.get("personalization") === "on";
      s.feedOrder = str(fd, "feedOrder") === "chronological" ? "chronological" : "recommended";
      s.exploreOtherPerspectives = fd.get("explore") === "on";
      s.hiddenTopics = str(fd, "hiddenTopics").split(",").map((x) => cleanText(x, 40).toLowerCase()).filter(Boolean).slice(0, 30);
    });
    revalidatePath("/", "layout");
    return { ok: true, message: (await getDict()).settings.saved };
  });
}

export async function resetRecommendationsAction() {
  const user = await getCurrentUser();
  if (!user) return;
  await mutate((d) => {
    const s = d.settings.find((x) => x.userId === user.id);
    if (s) s.affinity = {};
  });
  redirect("/settings?tab=feed&reset=1");
}

export async function updatePrivacyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    await mutate((d) => {
      const s = d.settings.find((x) => x.userId === user.id)!;
      s.showSensitive = fd.get("showSensitive") === "on";
      s.keepSearchHistory = fd.get("keepSearchHistory") === "on";
      if (!s.keepSearchHistory || fd.get("clearSearches") === "on") s.recentSearches = [];
    });
    revalidatePath("/", "layout");
    return { ok: true, message: (await getDict()).settings.saved };
  });
}

export async function createPseudonymAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await requireParticipant("post");
    const t = await getDict();
    const handle = str(fd, "handle").trim();
    const displayName = cleanText(str(fd, "displayName"), 50);
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(handle)) return { ok: false, fieldErrors: { handle: t.auth.handleHelp } };
    if (!displayName) return { ok: false, fieldErrors: { displayName: "Obligatorio" } };
    const d = db();
    if (d.pseudonyms.filter((p) => p.ownerId === user.id).length >= 3) return { ok: false, error: "Máximo 3 seudónimos." };
    if (d.pseudonyms.some((p) => p.handle.toLowerCase() === handle.toLowerCase()) || d.users.some((u) => u.handle.toLowerCase() === handle.toLowerCase()))
      return { ok: false, fieldErrors: { handle: t.auth.taken } };
    await mutate((d) => {
      d.pseudonyms.push({ id: newId(), ownerId: user.id, handle, displayName, bio: cleanText(str(fd, "bio"), 300), createdAt: nowIso() });
    });
    revalidatePath("/settings");
    return { ok: true, message: t.settings.saved };
  });
}

export async function startTotpAction() {
  const user = await getCurrentUser();
  if (!user || user.totpEnabled) return;
  await mutate((d) => {
    d.users.find((u) => u.id === user.id)!.totpSecret = generateTotpSecret();
  });
  revalidatePath("/settings");
}

export async function confirmTotpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    const t = await getDict();
    if (!user.totpSecret || !verifyTotp(user.totpSecret, str(fd, "code").trim())) return { ok: false, error: t.auth.invalidCode };
    await mutate((d) => {
      d.users.find((u) => u.id === user.id)!.totpEnabled = true;
    });
    revalidatePath("/settings");
    return { ok: true, message: t.settings.saved };
  });
}

export async function disableTotpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    const t = await getDict();
    if (!user.totpSecret || !verifyTotp(user.totpSecret, str(fd, "code").trim())) return { ok: false, error: t.auth.invalidCode };
    await mutate((d) => {
      const u = d.users.find((x) => x.id === user.id)!;
      u.totpEnabled = false;
      u.totpSecret = undefined;
    });
    revalidatePath("/settings");
    return { ok: true, message: t.settings.saved };
  });
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    const t = await getDict();
    if (!verifyPassword(str(fd, "current"), user.passwordHash)) return { ok: false, fieldErrors: { current: t.auth.invalid } };
    const next = str(fd, "next");
    if (next.length < 10) return { ok: false, fieldErrors: { next: t.auth.passwordHelp } };
    await mutate((d) => {
      const u = d.users.find((x) => x.id === user.id)!;
      u.passwordHash = hashPassword(next);
      u.updatedAt = nowIso();
    });
    await destroyOtherSessions(user.id);
    return { ok: true, message: t.settings.saved };
  });
}

export async function logoutOthersAction() {
  const user = await getCurrentUser();
  if (user) await destroyOtherSessions(user.id);
  redirect("/settings?tab=security");
}

/**
 * Supresión de cuenta (RGPD art. 17). Elimina perfil y datos personales.
 * Los comentarios se sustituyen por un marcador para no romper hilos ajenos.
 * Se conservan los registros de moderación, sin datos personales, por
 * obligaciones de transparencia (RSD) y para tramitar apelaciones de terceros.
 */
export async function deleteAccountAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    if (str(fd, "confirm") !== user.handle) return { ok: false, fieldErrors: { confirm: "No coincide" } };
    if (!verifyPassword(str(fd, "password"), user.passwordHash)) return { ok: false, fieldErrors: { password: (await getDict()).auth.invalid } };
    await mutate((d) => {
      const uid = user.id;
      const postIds = new Set(d.posts.filter((p) => p.authorId === uid).map((p) => p.id));
      d.posts = d.posts.filter((p) => !postIds.has(p.id));
      d.postVersions = d.postVersions.filter((v) => !postIds.has(v.postId));
      d.comments = d.comments.filter((c) => !postIds.has(c.postId));
      d.sources = d.sources.filter((s) => !postIds.has(s.postId) && s.addedBy !== uid);
      d.claims = d.claims.filter((c) => !postIds.has(c.postId) && c.raisedBy !== uid);
      d.corrections = d.corrections.filter((c) => !postIds.has(c.postId));
      d.investigationUpdates = d.investigationUpdates.filter((u) => !postIds.has(u.postId));
      d.pollVotes = d.pollVotes.filter((v) => !postIds.has(v.postId) && v.userId !== uid);
      for (const c of d.comments)
        if (c.authorId === uid) {
          c.status = "deleted";
          c.body = "";
          c.edits = [];
          c.quote = undefined;
          c.sourceUrl = undefined;
        }
      d.reactions = d.reactions.filter((r) => r.userId !== uid && !postIds.has(r.targetId));
      d.bookmarks = d.bookmarks.filter((b) => b.userId !== uid);
      d.follows = d.follows.filter((f) => f.followerId !== uid && f.followeeId !== uid);
      d.notifications = d.notifications.filter((n) => n.userId !== uid);
      d.messages = d.messages.filter((m) => m.senderId !== uid);
      d.conversations = d.conversations.filter((c) => !c.participantIds.includes(uid));
      d.pseudonyms = d.pseudonyms.filter((p) => p.ownerId !== uid);
      d.settings = d.settings.filter((s) => s.userId !== uid);
      d.reputationEvents = d.reputationEvents.filter((e) => e.userId !== uid);
      d.communityMembers = d.communityMembers.filter((m) => m.userId !== uid);
      d.sessions = d.sessions.filter((s) => s.userId !== uid);
      d.appeals = d.appeals.filter((a) => a.userId !== uid);
      const u = d.users.find((x) => x.id === uid)!;
      Object.assign(u, {
        handle: `deleted_${uid.slice(0, 8)}`,
        displayName: "[eliminado]",
        email: undefined,
        passwordHash: "",
        bio: "",
        avatarUrl: undefined,
        interests: [],
        totpSecret: undefined,
        totpEnabled: false,
        status: "deleted",
        updatedAt: nowIso(),
      });
    });
    await destroySession();
    redirect("/?deleted=1");
  });
}

export async function appealAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await currentOrThrow();
    const action = db().moderationActions.find((a) => a.id === str(fd, "actionId") && a.affectedUserId === user.id && !a.reversedAt);
    if (!action) throw new ActionError((await getDict()).common.notFound);
    if (db().appeals.some((a) => a.actionId === action.id)) return { ok: false, error: "Ya existe una apelación para esta decisión." };
    const text = cleanText(str(fd, "text"), 3000);
    if (text.length < 20) return { ok: false, fieldErrors: { text: "Explica tu apelación (mín. 20 caracteres)." } };
    await mutate((d) => {
      d.appeals.push({ id: newId(), actionId: action.id, userId: user.id, text, status: "open", createdAt: nowIso() });
    });
    revalidatePath("/settings");
    return { ok: true, message: "Apelación enviada. La revisará una persona distinta de quien tomó la decisión." };
  });
}

/** Búsquedas recientes: solo si el usuario lo permite (Configuración › Privacidad). */
export async function recordSearchAction(q: string) {
  const user = await getCurrentUser();
  const term = cleanText(q, 100);
  if (!user || term.length < 2) return;
  const s = db().settings.find((x) => x.userId === user.id);
  if (!s || !s.keepSearchHistory) return;
  await mutate(() => {
    s.recentSearches = [term, ...s.recentSearches.filter((x) => x !== term)].slice(0, 8);
  });
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { fieldErrors, run, str, type ActionState, ActionError } from "@/lib/actions";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession, getPending2faUser, promotePendingSession } from "@/lib/auth/session";
import { verifyTotp } from "@/lib/auth/totp";
import { defaultSettings } from "@/lib/db/seed";
import { db, mutate } from "@/lib/db/store";
import { getDict, getLocale } from "@/lib/i18n";
import { clientIp, limit } from "@/lib/security/rate-limit";
import { cleanText } from "@/lib/security/sanitize";
import { newId, nowIso } from "@/lib/util";

const RESERVED = new Set(["admin", "root", "realize", "moderator", "moderacion", "support", "anonymous", "deleted", "system"]);

const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : "/");

export async function registerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    // Protección anti-bots: campo trampa invisible y tiempo mínimo de rellenado.
    if (str(fd, "website") || Date.now() - Number(str(fd, "ts") || 0) < 2500) throw new ActionError(t.common.error);
    if (!(await limit("register"))) throw new ActionError(t.common.rateLimited);

    const schema = z.object({
      handle: z.string().trim().regex(/^[a-zA-Z0-9_]{3,24}$/, t.auth.handleHelp),
      displayName: z.string().trim().min(1).max(50),
      email: z.union([z.literal(""), z.string().trim().email().max(200)]),
      password: z.string().min(10, t.auth.passwordHelp).max(200),
    });
    const parsed = schema.safeParse({ handle: str(fd, "handle"), displayName: str(fd, "displayName") || str(fd, "handle"), email: str(fd, "email"), password: str(fd, "password") });
    if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
    const { handle, displayName, email, password } = parsed.data;
    const d = db();
    if (RESERVED.has(handle.toLowerCase()) || d.users.some((u) => u.handle.toLowerCase() === handle.toLowerCase()) || d.pseudonyms.some((p) => p.handle.toLowerCase() === handle.toLowerCase()))
      return { ok: false, fieldErrors: { handle: t.auth.taken } };
    if (email && d.users.some((u) => u.email?.toLowerCase() === email.toLowerCase())) return { ok: false, fieldErrors: { email: t.auth.emailTaken } };

    const id = newId();
    const locale = await getLocale();
    await mutate((d) => {
      d.users.push({
        id,
        handle,
        displayName: cleanText(displayName, 50),
        email: email || undefined,
        passwordHash: hashPassword(password),
        role: "user",
        bio: "",
        interests: [],
        status: "active",
        totpEnabled: false,
        isDemo: false,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
      d.settings.push(defaultSettings(id, locale));
    });
    await createSession(id);
    redirect("/settings?tab=profile&welcome=1");
  });
}

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    const identifier = str(fd, "identifier").trim().toLowerCase();
    if (!(await limit("login", `${await clientIp()}:${identifier}`))) throw new ActionError(t.common.rateLimited);
    const user = db().users.find((u) => u.handle.toLowerCase() === identifier || (u.email && u.email.toLowerCase() === identifier));
    // Se verifica siempre una contraseña para no revelar por tiempo si el usuario existe.
    const ok = verifyPassword(str(fd, "password"), user?.passwordHash ?? "scrypt$16384$AAAAAAAAAAAAAAAAAAAAAA==$AAAA");
    if (!user || !ok || user.status === "deleted") return { ok: false, error: t.auth.invalid };
    if (user.status === "suspended" && user.suspendedUntil && Date.parse(user.suspendedUntil) > Date.now()) {
      // Los usuarios suspendidos pueden entrar para leer y apelar, pero no participar.
    }
    const next = safeNext(str(fd, "next") || "/");
    if (user.totpEnabled && user.totpSecret) {
      await createSession(user.id, true);
      redirect(`/login/2fa?next=${encodeURIComponent(next)}`);
    }
    await createSession(user.id);
    redirect(next);
  });
}

export async function verify2faAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    const user = await getPending2faUser();
    if (!user || !user.totpSecret) redirect("/login");
    if (!(await limit("login", `2fa:${user.id}`))) throw new ActionError(t.common.rateLimited);
    if (!verifyTotp(user.totpSecret, str(fd, "code").trim())) return { ok: false, error: t.auth.invalidCode };
    await promotePendingSession();
    redirect(safeNext(str(fd, "next") || "/"));
  });
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

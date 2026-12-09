import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { db, mutate } from "../db/store";
import type { User } from "../db/types";
import { nowIso } from "../util";

const COOKIE = "rz_session";
const MAX_AGE_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string, pending2fa = false) {
  const token = randomBytes(32).toString("base64url");
  const ua = (await headers()).get("user-agent")?.slice(0, 200);
  await mutate((d) => {
    // Limpieza oportunista de sesiones caducadas.
    const now = Date.now();
    d.sessions = d.sessions.filter((s) => Date.parse(s.expiresAt) > now);
    d.sessions.push({
      id: hashToken(token),
      userId,
      pending2fa,
      createdAt: nowIso(),
      expiresAt: new Date(now + (pending2fa ? 10 * 60_000 : MAX_AGE_DAYS * 86_400_000)).toISOString(),
      userAgent: ua,
    });
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: pending2fa ? 600 : MAX_AGE_DAYS * 86_400,
  });
}

async function currentSessionRecord() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const id = hashToken(token);
  const s = db().sessions.find((x) => x.id === id);
  if (!s || Date.parse(s.expiresAt) < Date.now()) return null;
  return s;
}

/** Sesión pendiente de segundo factor (solo para /login/2fa). */
export async function getPending2faUser(): Promise<User | null> {
  const s = await currentSessionRecord();
  if (!s || !s.pending2fa) return null;
  return db().users.find((u) => u.id === s.userId) ?? null;
}

export async function promotePendingSession() {
  const s = await currentSessionRecord();
  if (!s) return;
  const userId = s.userId;
  await destroySession();
  await createSession(userId, false);
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const s = await currentSessionRecord();
  if (!s || s.pending2fa) return null;
  const u = db().users.find((x) => x.id === s.userId);
  if (!u || u.status === "deleted") return null;
  if (u.status === "suspended" && u.suspendedUntil && Date.parse(u.suspendedUntil) < Date.now()) {
    await mutate(() => {
      u.status = "active";
      u.suspendedUntil = undefined;
    });
  }
  return u;
});

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const id = hashToken(token);
    await mutate((d) => {
      d.sessions = d.sessions.filter((s) => s.id !== id);
    });
  }
  jar.delete(COOKIE);
}

export async function destroyOtherSessions(userId: string) {
  const token = (await cookies()).get(COOKIE)?.value;
  const keep = token ? hashToken(token) : "";
  await mutate((d) => {
    d.sessions = d.sessions.filter((s) => s.userId !== userId || s.id === keep);
  });
}

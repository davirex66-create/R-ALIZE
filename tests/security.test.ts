import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateTotpSecret, totpCode, verifyTotp } from "@/lib/auth/totp";
import { anonTag } from "@/lib/domain/anon";
import { cleanText, safeUrl, sanitizeRichHtml } from "@/lib/security/sanitize";
import { canEditComment, canEditPost, canViewPost, isModerator } from "@/lib/auth/permissions";
import type { Comment, Post, User } from "@/lib/db/types";

describe("contraseñas", () => {
  it("verifica la correcta y rechaza la incorrecta", () => {
    const h = hashPassword("una-clave-larga");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("una-clave-larga", h)).toBe(true);
    expect(verifyPassword("otra-clave", h)).toBe(false);
    expect(verifyPassword("x", "basura")).toBe(false);
  });
});

describe("TOTP", () => {
  it("acepta el código actual y rechaza otros", () => {
    const s = generateTotpSecret();
    const now = Date.now();
    expect(verifyTotp(s, totpCode(s, now), now)).toBe(true);
    expect(verifyTotp(s, totpCode(s, now - 30_000), now)).toBe(true);
    expect(verifyTotp(s, totpCode(s, now - 5 * 60_000), now)).toBe(false);
    expect(verifyTotp(s, "abc123", now)).toBe(false);
  });
  it("cumple el vector de prueba de RFC 6238 (SHA-1)", () => {
    // Secreto ASCII "12345678901234567890" en base32.
    expect(totpCode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082");
  });
});

describe("anonimato", () => {
  it("es estable dentro de un hilo y distinto entre hilos y usuarios", () => {
    expect(anonTag("u1", "post-a")).toBe(anonTag("u1", "post-a"));
    expect(anonTag("u1", "post-a")).not.toBe(anonTag("u1", "post-b"));
    expect(anonTag("u1", "post-a")).not.toBe(anonTag("u2", "post-a"));
    expect(anonTag("u1", "post-a")).toMatch(/^[0-9A-F]{4}$/);
  });
});

describe("saneado XSS", () => {
  it("elimina scripts, manejadores y esquemas peligrosos", () => {
    const out = sanitizeRichHtml('<p onclick="x()">Hola<script>alert(1)</script></p><a href="javascript:alert(1)">x</a><img src="http://evil/x.png" onerror="y()"><iframe src="https://evil.com"></iframe>');
    expect(out).not.toMatch(/script|onclick|onerror|javascript:|evil\.com/);
    expect(out).toContain("<p>Hola</p>");
  });
  it("conserva formato permitido y endurece enlaces", () => {
    const out = sanitizeRichHtml('<h2>T</h2><p><strong>a</strong> <a href="https://ejemplo.org">b</a></p><iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe>');
    expect(out).toContain("<h2>T</h2>");
    expect(out).toContain('rel="nofollow ugc noopener noreferrer"');
    expect(out).toContain("youtube-nocookie.com/embed/abcdefghijk");
  });
  it("limpia texto plano y URLs", () => {
    expect(cleanText("<b>hola</b>\u0000 mundo")).toBe("hola mundo");
    expect(safeUrl("javascript:alert(1)")).toBeUndefined();
    expect(safeUrl("https://a.org/x")).toBe("https://a.org/x");
  });
});

describe("permisos", () => {
  const base = { status: "active", totpEnabled: false, isDemo: false, interests: [], bio: "", passwordHash: "", displayName: "", createdAt: "", updatedAt: "" };
  const alice = { ...base, id: "a", handle: "alice", role: "user" } as User;
  const bob = { ...base, id: "b", handle: "bob", role: "user" } as User;
  const mod = { ...base, id: "m", handle: "mod", role: "moderator" } as User;
  const post = { id: "p", authorId: "a", status: "published", publishAt: new Date(Date.now() - 1000).toISOString() } as Post;
  const draft = { ...post, status: "draft" } as Post;
  const comment = { id: "c", authorId: "a", status: "visible" } as Comment;
  it("solo el autor edita (ni siquiera moderación)", () => {
    expect(canEditPost(alice, post)).toBe(true);
    expect(canEditPost(bob, post)).toBe(false);
    expect(canEditPost(mod, post)).toBe(false);
    expect(canEditComment(bob, comment)).toBe(false);
    expect(canEditComment(alice, comment)).toBe(true);
  });
  it("un suspendido no puede editar", () => {
    expect(canEditPost({ ...alice, status: "suspended" } as User, post)).toBe(false);
  });
  it("los borradores solo los ve el autor", () => {
    expect(canViewPost(null, draft)).toBe(false);
    expect(canViewPost(bob, draft)).toBe(false);
    expect(canViewPost(alice, draft)).toBe(true);
    expect(canViewPost(null, post)).toBe(true);
    expect(isModerator(mod)).toBe(true);
  });
});

/**
 * Prueba de extremo a extremo de los flujos principales de RƎALIZE.
 *
 * Uso:  npm run build && npm run test:e2e
 * Arranca `next start` en un puerto libre con una base de datos de demostración
 * NUEVA (directorio temporal) y recorre los flujos con Playwright (Chromium).
 */
import { spawn, execSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require("playwright");
} catch {
  pw = require(path.join(execSync("npm root -g").toString().trim(), "playwright"));
}

const PORT = Number(process.env.E2E_PORT || 3100);
const BASE = `http://localhost:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "realize-e2e-"));
const PASSWORD = "realize-demo-2026";
const USER = `e2e_${Date.now().toString(36).slice(-6)}`;

let passed = 0;
const failures = [];
async function step(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${String(e?.message ?? e).split("\n")[0]}`);
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

// Se lanza Next directamente (sin npx) en su propio grupo de procesos para poder
// cerrarlo por completo al terminar.
const server = spawn(process.execPath, [path.join("node_modules", "next", "dist", "bin", "next"), "start", "-p", String(PORT)], {
  env: { ...process.env, DATA_DIR, DEMO_PASSWORD: PASSWORD, NODE_ENV: "production", ANON_SECRET: "e2e-anon-secret-0123456789" },
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});
let serverLog = "";
server.stdout.on("data", (b) => (serverLog += b));
server.stderr.on("data", (b) => (serverLog += b));

async function waitForServer() {
  try {
    await fetch(BASE + "/");
    throw new Error(`El puerto ${PORT} ya está ocupado por otro proceso. Usa E2E_PORT=otro.`);
  } catch (e) {
    if (String(e.message).includes("ocupado")) throw e;
  }
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE + "/");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("El servidor no arrancó:\n" + serverLog);
}

async function login(browser, handle) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/login");
  await page.fill("#identifier", handle);
  await page.fill("#password", PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login")), page.click("form button[type=submit]")]);
  return { ctx, page };
}

const main = async () => {
  await waitForServer();
  const browser = await pw.chromium.launch();
  console.log(`\nRƎALIZE. e2e — ${BASE} — usuario ${USER}\n`);

  const anon = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const ap = await anon.newPage();
  const consoleErrors = [];
  ap.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  ap.on("pageerror", (e) => consoleErrors.push(e.message));

  let articleSlug = "";
  await step("Lectura pública sin registro: portada, THE BIG PICTURE y artículo", async () => {
    await ap.goto(BASE + "/");
    assert(await ap.getByText("The Big Picture", { exact: false }).first().isVisible(), "sin BIG PICTURE");
    await ap.locator("article h2 a, article a h2").first().click();
    await ap.waitForURL(/\/p\//);
    articleSlug = new URL(ap.url()).pathname.split("/")[2];
    await ap.locator("#post-title").waitFor();
    assert(await ap.getByRole("heading", { name: /The Other Side/i }).isVisible(), "sin THE OTHER SIDE");
  });

  await step("CRITICAL MODE se activa y muestra el análisis con sus límites", async () => {
    await ap.getByRole("button", { name: /Activar Critical Mode|Turn on Critical Mode/ }).click();
    assert(await ap.getByText(/Análisis heurístico automático|heuristic analysis/).isVisible(), "sin aviso de limitaciones");
    assert((await ap.locator(".cm-sentence").count()) > 5, "sin frases anotadas");
  });

  await step("Sin errores de consola ni de CSP en páginas públicas", async () => {
    for (const p of ["/explore", "/now", "/c/media", "/manifesto", "/search?q=privacidad", "/transparency"]) await ap.goto(BASE + p);
    assert(consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));
  });

  // ── Registro ────────────────────────────────────────────────
  const uctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const up = await uctx.newPage();
  await step("Registro con seudónimo (sin nombre legal ni correo)", async () => {
    await up.goto(BASE + "/register");
    await up.fill("#handle", USER);
    await up.fill("#password", PASSWORD);
    await up.waitForTimeout(2700); // tiempo mínimo anti-bots
    await Promise.all([up.waitForURL(/\/settings/), up.click("form button[type=submit]")]);
  });

  let anonSlug = "";
  await step("Publicación rápida anónima: muestra Anonymous #XXXX", async () => {
    await up.goto(BASE + "/publish?kind=quick");
    await up.fill("textarea[aria-label='Contenido'], textarea[aria-label='Content']", "Prueba e2e: una reflexión anónima sobre la verificación de fuentes.");
    await up.selectOption("#identity", "anonymous");
    await up.selectOption("#community", "random");
    await Promise.all([up.waitForURL(/\/p\//), up.click("button[name=intent][value=publish]")]);
    anonSlug = new URL(up.url()).pathname.split("/")[2];
    await up.getByText(/Anonymous\s*#[0-9A-F]{4}/).first().waitFor();
  });

  await step("El anonimato no filtra la identidad a otros lectores", async () => {
    const html = await (await fetch(`${BASE}/p/${anonSlug}`)).text();
    assert(!html.includes(USER), "el HTML público contiene el nombre de usuario");
  });

  let mySlug = "";
  await step("Artículo con el editor enriquecido (TipTap)", async () => {
    await up.goto(BASE + "/publish?kind=article");
    await up.fill("#title", "Artículo de prueba e2e sobre contraste de fuentes");
    await up.locator(".tiptap").click();
    await up.keyboard.type("Este es el cuerpo del artículo de prueba. Tiene suficientes palabras para superar la validación del servidor.");
    await up.locator("label", { hasText: /^Opinión$|^Opinion$/ }).click();
    await Promise.all([up.waitForURL(/\/p\/articulo-de-prueba/), up.click("button[name=intent][value=publish]")]);
    mySlug = new URL(up.url()).pathname.split("/")[2];
    assert((await up.locator("#post-title").textContent()).includes("Artículo de prueba e2e"), "titular incorrecto");
    await up.goto(`${BASE}/p/${mySlug}/edit`);
    assert(await up.getByText(/Historial de versiones|Version history/).isVisible(), "sin historial de versiones");
  });

  await step("Comentario jerárquico con tipo de aportación", async () => {
    await up.goto(`${BASE}/p/${articleSlug}`);
    await up.fill("#cbody-root", "Comentario e2e: ¿qué evidencia respalda la conclusión?");
    await up.selectOption("#ckind-root", "question");
    await up.locator("form:has(#cbody-root) button[type=submit]").click();
    await up.getByText("Comentario e2e: ¿qué evidencia").waitFor({ timeout: 10000 });
  });

  await step("Reacción de calidad y guardado persisten", async () => {
    await up.getByRole("button", { name: /Bien argumentado|Well argued/ }).first().click();
    await up.getByRole("button", { name: /^Guardar$|^Save$/ }).first().click();
    await up.waitForTimeout(800);
    await up.reload();
    assert((await up.getByRole("button", { name: /Bien argumentado|Well argued/ }).first().getAttribute("aria-pressed")) === "true", "la reacción no persistió");
    const title = (await up.locator("#post-title").textContent()).trim();
    await up.goto(BASE + "/saved");
    assert((await up.locator("main").textContent()).includes(title), "el guardado no aparece");
  });

  await step("Aportar una fuente a una publicación ajena", async () => {
    await up.goto(`${BASE}/p/${articleSlug}`);
    await up.locator("summary", { hasText: /Aportar evidencia|Add evidence/ }).first().click();
    await up.fill("#title", "Fuente de prueba e2e");
    await up.fill("#claim", "Afirmación concreta de prueba");
    await up.fill("#relevance", "Relevante para comprobar el flujo de evidencias.");
    await up.locator("form:has(#relevance) button[type=submit]").click();
    await up.getByText("Fuente de prueba e2e").last().waitFor({ timeout: 10000 });
  });

  await step("Reportar contenido", async () => {
    await up.goto(`${BASE}/p/${articleSlug}`);
    await up.locator("summary", { hasText: /Reportar|Report/ }).last().click();
    await up.locator("select[name=reason]").last().selectOption("misleading");
    await up.getByRole("button", { name: /Enviar reporte|Send report/ }).click();
    await up.getByText(/Reporte enviado|Report sent/).waitFor({ timeout: 10000 });
  });

  await step("Permisos: no puede editar contenido ajeno ni entrar en moderación", async () => {
    const r = await up.goto(`${BASE}/p/${articleSlug}/edit`);
    assert(r.status() === 404, `esperado 404, recibido ${r.status()}`);
    await up.goto(BASE + "/admin");
    assert(await up.getByText(/No tienes permisos|don't have permission/).isVisible(), "acceso a /admin");
    const conv = await up.goto(BASE + "/messages/00000000-0000-0000-0000-000000000000");
    assert(conv.status() === 404, "conversación ajena accesible");
  });

  // ── Moderación ──────────────────────────────────────────────
  const { ctx: mctx, page: mp } = await login(browser, "mod_lucia");
  await step("Moderadora oculta una publicación con motivo público", async () => {
    await mp.goto(`${BASE}/p/${mySlug}`);
    await mp.locator('a[href^="/admin/moderate?type=post"]').click();
    await mp.selectOption("select[name=action]", "hide_post");
    await mp.fill("textarea[name=reason]", "Prueba e2e: ocultación para comprobar el flujo de apelación.");
    await mp.getByRole("button", { name: "Registrar decisión" }).click();
    await mp.getByText("Acción registrada.").waitFor({ timeout: 10000 });
    const r = await fetch(`${BASE}/p/${mySlug}`);
    assert(r.status === 404, `la publicación oculta sigue pública (${r.status})`);
    const tr = await (await fetch(`${BASE}/transparency`)).text();
    assert(tr.includes("Prueba e2e: ocultación"), "la decisión no aparece en transparencia");
  });

  await step("El autor recibe notificación y apela", async () => {
    await up.goto(BASE + "/notifications");
    assert(await up.getByText(/Decisión de moderación/).first().isVisible(), "sin notificación");
    await up.goto(BASE + "/settings?tab=sanctions");
    await up.locator("textarea[name=text]").first().fill("Apelación e2e: la publicación cumple las normas y debería restaurarse.");
    await up.getByRole("button", { name: /Apelar|Appeal/ }).first().click();
    // Tras revalidar, la página muestra la apelación registrada en lugar del formulario.
    await up.getByText("Apelación e2e: la publicación cumple").waitFor({ timeout: 10000 });
  });

  await step("Quien decidió no puede resolver su propia apelación", async () => {
    await mp.goto(BASE + "/admin?tab=appeals");
    assert(await mp.getByText(/Tú tomaste la decisión original/).first().isVisible(), "la moderadora puede resolver su propia apelación");
  });

  const { ctx: actx, page: adp } = await login(browser, "redaccion");
  await step("Otra persona revisa la apelación y revierte la decisión", async () => {
    await adp.goto(BASE + "/admin?tab=appeals");
    const card = adp.locator("li", { hasText: "Apelación e2e" });
    await card.locator("textarea[name=response]").fill("Revisado: se restaura la publicación. Gracias por apelar.");
    await card.getByRole("button", { name: "Revertir decisión" }).click();
    await card.waitFor({ state: "detached", timeout: 10000 });
    const r = await fetch(`${BASE}/p/${mySlug}`);
    assert(r.status === 200, `no se restauró (${r.status})`);
  });

  await step("Exportación de datos personales (RGPD)", async () => {
    const r = await up.request.get(BASE + "/api/me/export");
    assert(r.ok(), "export no OK");
    const j = await r.json();
    assert(j.profile.handle === USER && j.posts.length >= 2 && !("passwordHash" in j.profile), "exportación incompleta o con datos sensibles");
    const unauth = await fetch(BASE + "/api/me/export");
    assert(unauth.status === 401, "exportación sin sesión");
  });

  await step("Idioma inglés y modo claro desde cookies", async () => {
    const c = await browser.newContext();
    await c.addCookies([
      { name: "rz_locale", value: "en", url: BASE },
      { name: "rz_theme", value: "light", url: BASE },
    ]);
    const p = await c.newPage();
    await p.goto(BASE + "/");
    assert(await p.getByRole("link", { name: "For you" }).isVisible(), "no está en inglés");
    assert((await p.locator("html").getAttribute("data-theme")) === "light", "no está en modo claro");
    await c.close();
  });

  await step("Móvil: navegación inferior y sin desplazamiento horizontal", async () => {
    const c = await browser.newContext({ ...pw.devices["iPhone 13"] });
    const p = await c.newPage();
    for (const route of ["/", `/p/${articleSlug}`, "/explore", "/c/media"]) {
      await p.goto(BASE + route);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert(overflow <= 1, `${route} desborda ${overflow}px`);
    }
    assert(await p.getByRole("navigation", { name: /Menú|Menu/ }).isVisible(), "sin barra inferior");
    await c.close();
  });

  await Promise.all([anon.close(), uctx.close(), mctx.close(), actx.close()]);
  await browser.close();
};

main()
  .catch((e) => {
    failures.push("fatal");
    console.error(e);
  })
  .finally(() => {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
    fs.rmSync(DATA_DIR, { recursive: true, force: true });
    console.log(`\n${passed} correctas, ${failures.length} fallidas${failures.length ? ": " + failures.join(", ") : ""}\n`);
    process.exit(failures.length ? 1 : 0);
  });

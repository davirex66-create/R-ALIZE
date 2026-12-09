"use server";

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, fieldErrors, requireParticipant, run, str, type ActionState } from "@/lib/actions";
import { canEditPost } from "@/lib/auth/permissions";
import { db, mutate, UPLOAD_DIR } from "@/lib/db/store";
import { NATURES, POST_KINDS, SOURCE_TYPES, type Post, type Source } from "@/lib/db/types";
import { addReputation, notify } from "@/lib/domain/services";
import { isPublic } from "@/lib/domain/view";
import { getDict } from "@/lib/i18n";
import { cleanText, safeUrl, sanitizeRichHtml } from "@/lib/security/sanitize";
import { countWords, excerptOf, htmlToText, newId, nowIso, readingMinutes, slugify } from "@/lib/util";

const RICH_KINDS: Post["kind"][] = ["article", "investigation", "counterpoint", "debate"];

/** Convierte texto plano en párrafos HTML seguros. */
function textToHtml(text: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

const sourceSchema = z.object({
  url: z.string().optional(),
  title: z.string().trim().min(2).max(300),
  author: z.string().trim().max(200).optional(),
  date: z.string().trim().max(40).optional(),
  type: z.enum(SOURCE_TYPES as [string, ...string[]]),
  relevance: z.string().trim().max(1000).default(""),
  claim: z.string().trim().max(500).default(""),
  stance: z.enum(["supports", "challenges", "context"]).default("supports"),
});

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function savePostAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const t = await getDict();
    const user = await requireParticipant(str(fd, "id") ? undefined : "post");
    const d = db();
    const editing = str(fd, "id") ? d.posts.find((p) => p.id === str(fd, "id")) : undefined;
    if (str(fd, "id") && (!editing || !canEditPost(user, editing))) throw new ActionError(t.admin.noAccess);

    const kind = (editing?.kind ?? str(fd, "kind")) as Post["kind"];
    if (!POST_KINDS.includes(kind)) throw new ActionError(t.common.error);
    const intent = str(fd, "intent") === "draft" ? "draft" : "publish";

    const rawBody = str(fd, "body");
    const body = RICH_KINDS.includes(kind) ? sanitizeRichHtml(rawBody) : textToHtml(cleanText(rawBody, 6000));
    const text = htmlToText(body);
    const isQuick = kind === "quick";

    const schema = z.object({
      title: isQuick ? z.string().max(200) : z.string().trim().min(5, "Mínimo 5 caracteres").max(200),
      subtitle: z.string().trim().max(400),
      community: z.string().refine((s) => d.communities.some((c) => c.slug === s && c.status === "active"), "Comunidad no válida"),
      nature: z.enum(NATURES as [string, ...string[]]),
      identityMode: z.enum(["profile", "pseudonym", "anonymous"]),
      text: kind === "poll" ? z.string().max(6000) : z.string().min(isQuick ? 2 : 20, "Contenido demasiado corto").max(isQuick ? 2000 : 200_000),
    });
    const parsed = schema.safeParse({
      title: str(fd, "title"),
      subtitle: str(fd, "subtitle"),
      community: str(fd, "community"),
      nature: str(fd, "nature"),
      identityMode: str(fd, "identityMode") || "profile",
      text,
    });
    if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
    const v = parsed.data;

    let pseudonymId: string | undefined;
    if (v.identityMode === "pseudonym") {
      const ps = d.pseudonyms.find((p) => p.id === str(fd, "pseudonymId") && p.ownerId === user.id);
      if (!ps) return { ok: false, fieldErrors: { identityMode: t.identity.noPseudonyms } };
      pseudonymId = ps.id;
    }

    const tags = [...new Set(str(fd, "tags").split(",").map((s) => cleanText(s, 40).toLowerCase().replace(/^#/, "")).filter(Boolean))].slice(0, 8);
    const communityId = d.communities.find((c) => c.slug === v.community)!.id;
    const publishAtRaw = str(fd, "publishAt");
    const publishAt = publishAtRaw && !Number.isNaN(Date.parse(publishAtRaw)) ? new Date(publishAtRaw).toISOString() : nowIso();
    const coverUrl = str(fd, "coverUrl").startsWith("/media/") ? str(fd, "coverUrl") : safeUrl(str(fd, "coverUrl"))?.startsWith("https://") ? safeUrl(str(fd, "coverUrl")) : undefined;
    const footnotes = parseJson<{ n: number; text: string }[]>(str(fd, "footnotes"), [])
      .slice(0, 50)
      .map((f, i) => ({ n: i + 1, text: cleanText(String(f.text ?? ""), 1000) }))
      .filter((f) => f.text);

    let poll: Post["poll"];
    if (kind === "poll") {
      const options = parseJson<string[]>(str(fd, "pollOptions"), []).map((o) => cleanText(String(o), 120)).filter(Boolean);
      if (options.length < 2 || options.length > 8) return { ok: false, fieldErrors: { pollOptions: "2–8 opciones" } };
      poll = editing?.poll ?? { options: options.map((label, i) => ({ id: `o${i + 1}`, label })) };
    }

    let counterpointOf: string | undefined = editing?.counterpointOf;
    if (kind === "counterpoint" && !editing) {
      const parent = d.posts.find((p) => p.id === str(fd, "counterpointOf"));
      if (!parent || !isPublic(parent)) return { ok: false, error: "El contrapunto debe responder a una publicación existente." };
      counterpointOf = parent.id;
    }

    const eventId = d.events.some((e) => e.id === str(fd, "eventId")) ? str(fd, "eventId") : undefined;
    const sources = parseJson<unknown[]>(str(fd, "sources"), [])
      .slice(0, 30)
      .map((s) => sourceSchema.safeParse(s))
      .filter((r) => r.success)
      .map((r) => r.data!);

    const words = countWords(text);
    const title = isQuick ? cleanText(v.title || text, 200).slice(0, 120) : cleanText(v.title, 200);
    const now = nowIso();
    const status: Post["status"] = intent === "draft" ? "draft" : "published";

    const investigation: Post["investigation"] =
      kind === "investigation"
        ? editing?.investigation ?? {
            hypothesis: cleanText(str(fd, "hypothesis"), 2000),
            context: cleanText(str(fd, "context"), 4000),
            openQuestions: str(fd, "openQuestions").split("\n").map((q) => cleanText(q, 400)).filter(Boolean).slice(0, 30),
            findings: [],
            contradictions: [],
            provisional: "",
            timeline: [{ id: newId(), date: now.slice(0, 10), text: "Apertura de la investigación." }],
            documents: [],
          }
        : undefined;

    const fields = {
      title,
      subtitle: v.subtitle ? cleanText(v.subtitle, 400) : undefined,
      body,
      excerpt: excerptOf(v.subtitle || text, 240),
      coverUrl,
      coverCaption: cleanText(str(fd, "coverCaption"), 300) || undefined,
      nature: v.nature as Post["nature"],
      tags,
      communityId,
      wordCount: words,
      readingMinutes: readingMinutes(words),
      footnotes,
      sensitive: cleanText(str(fd, "sensitive"), 200) || undefined,
      debateClaim: kind === "debate" ? cleanText(str(fd, "debateClaim") || title, 400) : undefined,
      eventId,
    };

    let slug = "";
    if (editing) {
      const versionNote = cleanText(str(fd, "versionNote"), 300) || "Edición";
      await mutate((d) => {
        const p = d.posts.find((x) => x.id === editing.id)!;
        const changed = p.body !== fields.body || p.title !== fields.title || p.subtitle !== fields.subtitle;
        Object.assign(p, fields, {
          updatedAt: now,
          // Una vez publicada, no vuelve a borrador; un borrador sí puede publicarse.
          status: p.status === "draft" ? status : p.status,
          publishAt: p.status === "draft" ? publishAt : p.publishAt,
          identityMode: p.status === "draft" ? v.identityMode : p.identityMode,
          pseudonymId: p.status === "draft" ? pseudonymId : p.pseudonymId,
        });
        if (changed) d.postVersions.push({ id: newId(), postId: p.id, title: p.title, subtitle: p.subtitle, body: p.body, note: versionNote, createdAt: now });
        slug = p.slug;
      });
    } else {
      const id = newId();
      slug = `${slugify(title) || "post"}-${id.slice(0, 6)}`;
      await mutate((d) => {
        const post: Post = {
          id,
          slug,
          kind,
          authorId: user.id,
          identityMode: v.identityMode as Post["identityMode"],
          pseudonymId,
          lang: (str(fd, "lang") === "en" ? "en" : "es") as Post["lang"],
          status,
          publishAt,
          createdAt: now,
          updatedAt: now,
          counterpointOf,
          investigation,
          poll,
          locked: false,
          featured: false,
          isDemo: false,
          ...fields,
        };
        d.posts.push(post);
        d.postVersions.push({ id: newId(), postId: id, title: post.title, subtitle: post.subtitle, body: post.body, note: "Versión inicial", createdAt: now });
        for (const s of sources) {
          const src: Source = {
            id: newId(),
            postId: id,
            addedBy: user.id,
            url: safeUrl(s.url),
            title: cleanText(s.title, 300),
            author: s.author ? cleanText(s.author, 200) : undefined,
            date: s.date ? cleanText(s.date, 40) : undefined,
            type: s.type as Source["type"],
            relevance: cleanText(s.relevance, 1000),
            claim: cleanText(s.claim, 500),
            stance: s.stance,
            createdAt: now,
            isDemo: false,
          };
          d.sources.push(src);
        }
        if (status === "published" && counterpointOf) {
          addReputation(d, user.id, 2, "counterpoint_published", id);
          const parent = d.posts.find((p) => p.id === counterpointOf)!;
          if (parent.authorId !== user.id) notify(d, parent.authorId, "counterpoint", `Nuevo contrapunto a «${parent.title.slice(0, 80)}».`, `/p/${slug}`);
        }
      });
    }
    revalidatePath("/", "layout");
    redirect(status === "draft" ? `/p/${slug}/edit?saved=1` : `/p/${slug}`);
  });
}

export async function deletePostAction(fd: FormData) {
  const user = await requireParticipant();
  const post = db().posts.find((p) => p.id === str(fd, "postId"));
  if (!post || !canEditPost(user, post)) return;
  await mutate((d) => {
    const id = post.id;
    const commentIds = new Set(d.comments.filter((c) => c.postId === id).map((c) => c.id));
    d.posts = d.posts.filter((p) => p.id !== id);
    d.postVersions = d.postVersions.filter((v) => v.postId !== id);
    d.comments = d.comments.filter((c) => c.postId !== id);
    d.reactions = d.reactions.filter((r) => r.targetId !== id && !commentIds.has(r.targetId));
    d.sources = d.sources.filter((s) => s.postId !== id);
    d.claims = d.claims.filter((c) => c.postId !== id);
    d.corrections = d.corrections.filter((c) => c.postId !== id);
    d.bookmarks = d.bookmarks.filter((b) => b.targetId !== id);
    d.pollVotes = d.pollVotes.filter((v) => v.postId !== id);
    d.investigationUpdates = d.investigationUpdates.filter((u) => u.postId !== id);
    for (const p of d.posts) if (p.counterpointOf === id) p.counterpointOf = undefined;
  });
  revalidatePath("/", "layout");
  redirect("/");
}

export async function restoreVersionAction(fd: FormData) {
  const user = await requireParticipant();
  const d = db();
  const post = d.posts.find((p) => p.id === str(fd, "postId"));
  const version = d.postVersions.find((v) => v.id === str(fd, "versionId") && v.postId === post?.id);
  if (!post || !version || !canEditPost(user, post)) return;
  await mutate((d) => {
    const p = d.posts.find((x) => x.id === post.id)!;
    p.title = version.title;
    p.subtitle = version.subtitle;
    p.body = version.body;
    const text = htmlToText(p.body);
    p.wordCount = countWords(text);
    p.readingMinutes = readingMinutes(p.wordCount);
    p.updatedAt = nowIso();
    d.postVersions.push({ id: newId(), postId: p.id, title: p.title, subtitle: p.subtitle, body: p.body, note: `Restaurada la versión del ${version.createdAt.slice(0, 16).replace("T", " ")}`, createdAt: nowIso() });
  });
  revalidatePath(`/p/${post.slug}`);
  redirect(`/p/${post.slug}/edit?restored=1`);
}

export async function addCorrectionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await requireParticipant();
    const post = db().posts.find((p) => p.id === str(fd, "postId"));
    if (!post || !canEditPost(user, post)) throw new ActionError((await getDict()).admin.noAccess);
    const text = cleanText(str(fd, "text"), 2000);
    if (text.length < 10) return { ok: false, fieldErrors: { text: "Mínimo 10 caracteres" } };
    await mutate((d) => {
      const id = newId();
      d.corrections.push({ id, postId: post.id, authorId: user.id, text, createdAt: nowIso() });
      // Reconocer errores suma credibilidad (una vez por publicación).
      if (!d.reputationEvents.some((e) => e.reason === "correction_published" && e.refId === post.id)) addReputation(d, user.id, 5, "correction_published", post.id);
      for (const b of d.bookmarks.filter((b) => b.targetId === post.id && b.userId !== user.id))
        notify(d, b.userId, "source", `Se ha publicado una corrección en «${post.title.slice(0, 80)}».`, `/p/${post.slug}#corrections`);
    });
    revalidatePath(`/p/${post.slug}`);
    return { ok: true };
  });
}

const INVESTIGATION_FIELDS = ["update", "timeline", "openQuestions", "findings", "contradictions", "provisional", "documents"] as const;

export async function investigationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await requireParticipant();
    const post = db().posts.find((p) => p.id === str(fd, "postId"));
    if (!post || post.kind !== "investigation" || !canEditPost(user, post)) throw new ActionError((await getDict()).admin.noAccess);
    const field = str(fd, "field") as (typeof INVESTIGATION_FIELDS)[number];
    if (!INVESTIGATION_FIELDS.includes(field)) throw new ActionError("Campo no válido");
    const text = cleanText(str(fd, "text"), 2000);
    if (text.length < 3) return { ok: false, fieldErrors: { text: "Texto demasiado corto" } };
    const now = nowIso();
    await mutate((d) => {
      const p = d.posts.find((x) => x.id === post.id)!;
      const inv = p.investigation!;
      let summary = "";
      switch (field) {
        case "timeline":
          inv.timeline.push({ id: newId(), date: /^\d{4}-\d{2}-\d{2}$/.test(str(fd, "date")) ? str(fd, "date") : now.slice(0, 10), text, sourceUrl: safeUrl(str(fd, "url")) });
          inv.timeline.sort((a, b) => a.date.localeCompare(b.date));
          summary = `Cronología: ${text}`;
          break;
        case "documents": {
          const url = safeUrl(str(fd, "url"));
          if (!url) throw new ActionError("URL no válida");
          inv.documents.push({ id: newId(), label: text, url });
          summary = `Documento añadido: ${text}`;
          break;
        }
        case "provisional":
          inv.provisional = text;
          summary = `Conclusión provisional actualizada: ${text}`;
          break;
        case "openQuestions":
        case "findings":
        case "contradictions":
          inv[field].push(text);
          summary = `${field === "openQuestions" ? "Nueva pregunta" : field === "findings" ? "Nuevo hallazgo" : "Nueva contradicción"}: ${text}`;
          break;
        case "update":
          summary = text;
          break;
      }
      p.updatedAt = now;
      d.investigationUpdates.push({ id: newId(), postId: p.id, authorId: user.id, text: summary.slice(0, 2000), createdAt: now });
      addReputation(d, user.id, 2, "investigation_update", p.id);
    });
    revalidatePath(`/p/${post.slug}`);
    return { ok: true };
  });
}

export async function votePollAction(fd: FormData) {
  const user = await requireParticipant("reaction");
  const post = db().posts.find((p) => p.id === str(fd, "postId"));
  const optionId = str(fd, "optionId");
  if (!post || !post.poll || !isPublic(post) || !post.poll.options.some((o) => o.id === optionId)) return;
  if (post.poll.closesAt && Date.parse(post.poll.closesAt) < Date.now()) return;
  await mutate((d) => {
    if (d.pollVotes.some((v) => v.postId === post.id && v.userId === user.id)) return;
    d.pollVotes.push({ postId: post.id, optionId, userId: user.id, createdAt: nowIso() });
  });
  revalidatePath(`/p/${post.slug}`);
}

/** Subida de imágenes: validación por firma binaria (no por extensión), máx. 5 MB, sin SVG. */
const SIGNATURES: [string, number[], string][] = [
  ["png", [0x89, 0x50, 0x4e, 0x47], "image/png"],
  ["jpg", [0xff, 0xd8, 0xff], "image/jpeg"],
  ["gif", [0x47, 0x49, 0x46, 0x38], "image/gif"],
  ["webp", [0x52, 0x49, 0x46, 0x46], "image/webp"],
];

export async function uploadImageAction(fd: FormData): Promise<{ url?: string; error?: string }> {
  try {
    await requireParticipant("upload");
  } catch (e) {
    return { error: (e as Error).message };
  }
  const file = fd.get("file");
  if (!(file instanceof File)) return { error: "Archivo no válido" };
  if (file.size > 5 * 1024 * 1024) return { error: "Máximo 5 MB" };
  const buf = Buffer.from(await file.arrayBuffer());
  const match = SIGNATURES.find(([, sig]) => sig.every((b, i) => buf[i] === b));
  if (!match) return { error: "Formato no permitido (PNG, JPG, GIF o WebP)" };
  if (match[0] === "webp" && buf.subarray(8, 12).toString("ascii") !== "WEBP") return { error: "Formato no permitido" };
  const name = `${randomUUID()}.${match[0]}`;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return { url: `/media/${name}` };
}

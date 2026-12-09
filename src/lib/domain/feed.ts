import "server-only";
import { db } from "../db/store";
import type { Post, User, UserSettings } from "../db/types";
import { isPublic, sourceStatusOf, toCard, type PostCard } from "./view";

export const FEED_TABS = ["for_you", "latest", "trending", "following", "investigations", "unanswered", "most_debated", "counterpoints"] as const;
export type FeedTab = (typeof FEED_TABS)[number];
export const PAGE_SIZE = 10;

/**
 * Códigos de motivo de recomendación. La interfaz los traduce y los muestra en
 * «¿Por qué veo esto?».
 */
export type WhyCode =
  | "recent"
  | "interest"
  | "tag"
  | "sourced"
  | "quality"
  | "correction"
  | "longform"
  | "counterpoint"
  | "diversity"
  | "chronological"
  | "general";

const HOUR = 3_600_000;

function settingsFor(user: User | null): UserSettings | undefined {
  return user ? db().settings.find((s) => s.userId === user.id) : undefined;
}

/** Penalización por comportamiento manipulativo (no por la opinión expresada). */
function manipulationPenalty(p: Post): number {
  const d = db();
  let penalty = 0;
  const openSpam = d.reports.filter((r) => r.targetId === p.id && r.status === "open" && ["spam", "scam", "coordinated", "malware"].includes(r.reason));
  if (new Set(openSpam.map((r) => r.reporterId)).size >= 2) penalty += 15;
  // Votos coordinados: mayoría de reacciones procedentes de cuentas con < 24 h.
  const reactions = d.reactions.filter((r) => r.targetId === p.id);
  if (reactions.length >= 6) {
    const fresh = reactions.filter((r) => {
      const u = d.users.find((x) => x.id === r.userId);
      return u && Date.parse(r.createdAt) - Date.parse(u.createdAt) < 24 * HOUR;
    }).length;
    if (fresh / reactions.length > 0.5) penalty += 20;
  }
  return penalty;
}

function qualityPoints(p: Post): number {
  let q = 0;
  for (const r of db().reactions) {
    if (r.targetId !== p.id) continue;
    if (r.type === "well_argued" || r.type === "informative" || r.type === "adds_context") q += 3;
    else if (r.type === "made_me_think") q += 2;
    // «Necesita fuentes» y «Cuestionable» NO restan: no determinan la verdad
    // ni deben castigar una opinión impopular. Se usan para pedir contraste.
  }
  return q;
}

export function scorePost(p: Post, s: UserSettings | undefined, now = Date.now()): { score: number; why: WhyCode[] } {
  const d = db();
  const why: WhyCode[] = [];
  const hours = (now - Date.parse(p.publishAt)) / HOUR;
  const recency = 40 * Math.exp(-hours / 36);
  let score = recency;
  if (hours < 12) why.push("recent");

  const q = qualityPoints(p);
  if (q > 0) {
    score += 10 * Math.log2(1 + q);
    if (q >= 6) why.push("quality");
  }

  const st = sourceStatusOf(p);
  if (st === "sourced") (score += 8), why.push("sourced");
  else if (st === "partial" || st === "contested") score += 4;
  else if (st === "none") score -= 4;

  const weekAgo = now - 7 * 24 * HOUR;
  if (
    d.corrections.some((c) => c.postId === p.id && Date.parse(c.createdAt) > weekAgo) ||
    d.investigationUpdates.some((u) => u.postId === p.id && Date.parse(u.createdAt) > weekAgo)
  ) {
    score += 4;
    why.push("correction");
  }
  if (p.kind === "article" || p.kind === "investigation") (score += 4), why.push("longform");
  if (p.kind === "counterpoint") (score += 3), why.push("counterpoint");

  if (s?.personalization) {
    const community = d.communities.find((c) => c.id === p.communityId)?.slug ?? "";
    if (s.interests.includes(community)) (score += 12), why.push("interest");
    const tagHits = p.tags.filter((t) => s.interests.includes(t)).length;
    if (tagHits) (score += Math.min(12, tagHits * 6)), why.push("tag");
    score += Math.min(8, s.affinity[community] ?? 0);
  }

  score -= manipulationPenalty(p);
  if (why.length === 0) why.push("general");
  return { score, why };
}

function hiddenFor(p: Post, s?: UserSettings): boolean {
  if (!s || s.hiddenTopics.length === 0) return false;
  const slug = db().communities.find((c) => c.id === p.communityId)?.slug ?? "";
  const hidden = s.hiddenTopics.map((x) => x.toLowerCase());
  return hidden.includes(slug) || p.tags.some((t) => hidden.includes(t.toLowerCase()));
}

/** Evita rachas de la misma comunidad y, si se desea, intercala perspectivas distintas. */
function diversify(items: { p: Post; score: number; why: WhyCode[] }[], explore: boolean) {
  const out: typeof items = [];
  const pool = [...items];
  while (pool.length) {
    const lastTwo = out.slice(-2).map((x) => x.p.communityId);
    let idx = pool.findIndex((x) => !(lastTwo.length === 2 && lastTwo.every((c) => c === x.p.communityId)));
    if (explore && out.length > 0 && out.length % 5 === 4) {
      const seen = new Set(out.map((x) => x.p.communityId));
      const alt = pool.findIndex((x) => x.p.kind === "counterpoint" || !seen.has(x.p.communityId));
      if (alt >= 0) {
        idx = alt;
        if (!pool[alt].why.includes("diversity")) pool[alt].why.push("diversity");
      }
    }
    out.push(pool.splice(idx < 0 ? 0 : idx, 1)[0]);
  }
  return out;
}

export interface FeedResult {
  items: PostCard[];
  page: number;
  hasMore: boolean;
  mode: "recommended" | "chronological" | "general";
}

export function getFeed(tab: FeedTab, user: User | null, page = 1): FeedResult {
  const d = db();
  const s = settingsFor(user);
  const now = Date.now();
  let posts = d.posts.filter((p) => isPublic(p, now) && !hiddenFor(p, s));
  const bySort = (a: Post, b: Post) => Date.parse(b.publishAt) - Date.parse(a.publishAt);
  let ranked: { p: Post; score: number; why: WhyCode[] }[];
  let mode: FeedResult["mode"] = "chronological";

  switch (tab) {
    case "for_you": {
      if (s?.feedOrder === "chronological") {
        ranked = posts.sort(bySort).map((p) => ({ p, score: 0, why: ["chronological"] }));
      } else {
        mode = s?.personalization ? "recommended" : "general";
        const scored = posts.map((p) => ({ p, ...scorePost(p, s?.personalization ? s : undefined, now) }));
        scored.sort((a, b) => b.score - a.score);
        ranked = diversify(scored, s?.exploreOtherPerspectives ?? true);
      }
      break;
    }
    case "latest":
      ranked = posts.sort(bySort).map((p) => ({ p, score: 0, why: ["chronological"] }));
      break;
    case "following": {
      const ids = new Set(user ? d.follows.filter((f) => f.followerId === user.id).map((f) => f.followeeId) : []);
      // Solo publicaciones firmadas con perfil: seguir a alguien nunca revela su actividad anónima o seudónima.
      posts = posts.filter((p) => p.identityMode === "profile" && ids.has(p.authorId));
      ranked = posts.sort(bySort).map((p) => ({ p, score: 0, why: ["chronological"] }));
      break;
    }
    case "trending": {
      const since = now - 72 * HOUR;
      ranked = posts
        .map((p) => {
          const recentReactions = d.reactions.filter((r) => r.targetId === p.id && Date.parse(r.createdAt) > since).length;
          const recentComments = d.comments.filter((c) => c.postId === p.id && Date.parse(c.createdAt) > since).length;
          return { p, score: recentReactions + recentComments * 2 - manipulationPenalty(p), why: ["quality"] as WhyCode[] };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score);
      mode = "general";
      break;
    }
    case "investigations": {
      const lastUpdate = (p: Post) =>
        Math.max(Date.parse(p.updatedAt), ...d.investigationUpdates.filter((u) => u.postId === p.id).map((u) => Date.parse(u.createdAt)));
      ranked = posts
        .filter((p) => p.kind === "investigation")
        .sort((a, b) => lastUpdate(b) - lastUpdate(a))
        .map((p) => ({ p, score: 0, why: ["correction"] }));
      break;
    }
    case "unanswered": {
      const unansweredSlug = d.communities.find((c) => c.slug === "unanswered")?.id;
      ranked = posts
        .filter((p) => p.kind === "question" || p.communityId === unansweredSlug)
        .map((p) => ({ p, score: -d.comments.filter((c) => c.postId === p.id).length, why: ["general"] as WhyCode[] }))
        .sort((a, b) => b.score - a.score || bySort(a.p, b.p));
      break;
    }
    case "most_debated": {
      ranked = posts
        .map((p) => {
          const cs = d.comments.filter((c) => c.postId === p.id && c.status === "visible");
          const diversity = new Set(cs.map((c) => c.stance ?? c.kind)).size;
          return { p, score: cs.length + diversity * 2, why: ["general"] as WhyCode[] };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score);
      mode = "general";
      break;
    }
    case "counterpoints":
      ranked = posts.filter((p) => p.kind === "counterpoint").sort(bySort).map((p) => ({ p, score: 0, why: ["counterpoint"] }));
      break;
  }

  const start = (page - 1) * PAGE_SIZE;
  const slice = ranked.slice(start, start + PAGE_SIZE);
  return {
    items: slice.map(({ p, why }) => ({ ...toCard(p), why })),
    page,
    hasMore: ranked.length > start + PAGE_SIZE,
    mode,
  };
}

/** Listados por tipo / comunidad / etiqueta (siempre cronológicos). */
export function listPosts(filter: { kind?: Post["kind"] | Post["kind"][]; communityId?: string; tag?: string; authorId?: string; profileOnly?: boolean; pseudonymId?: string; q?: string; sort?: "new" | "top" }, page = 1, pageSize = PAGE_SIZE) {
  const now = Date.now();
  const kinds = filter.kind ? (Array.isArray(filter.kind) ? filter.kind : [filter.kind]) : null;
  let posts = db().posts.filter(
    (p) =>
      isPublic(p, now) &&
      (!kinds || kinds.includes(p.kind)) &&
      (!filter.communityId || p.communityId === filter.communityId) &&
      (!filter.tag || p.tags.map((t) => t.toLowerCase()).includes(filter.tag.toLowerCase())) &&
      (!filter.authorId || (p.authorId === filter.authorId && (!filter.profileOnly || p.identityMode === "profile"))) &&
      (!filter.pseudonymId || (p.identityMode === "pseudonym" && p.pseudonymId === filter.pseudonymId)) &&
      (!filter.q || (p.title + " " + p.excerpt + " " + p.tags.join(" ")).toLowerCase().includes(filter.q.toLowerCase())),
  );
  if (filter.sort === "top") posts = posts.sort((a, b) => qualityPoints(b) - qualityPoints(a));
  else posts = posts.sort((a, b) => Date.parse(b.publishAt) - Date.parse(a.publishAt));
  const start = (page - 1) * pageSize;
  return { items: posts.slice(start, start + pageSize).map(toCard), hasMore: posts.length > start + pageSize, total: posts.length };
}

/** Registra afinidad implícita (solo si la personalización está activa). */
export function affinityKey(p: Post) {
  return db().communities.find((c) => c.id === p.communityId)?.slug ?? "";
}

export function rightRail() {
  const d = db();
  const now = Date.now();
  const pub = d.posts.filter((p) => isPublic(p, now));
  const weekAgo = now - 7 * 24 * HOUR;
  const dayAgo = now - 24 * HOUR;

  const tagCounts = new Map<string, number>();
  for (const p of pub) {
    if (Date.parse(p.publishAt) < now - 30 * 24 * HOUR) continue;
    const w = 1 + d.comments.filter((c) => c.postId === p.id).length * 0.5;
    for (const t of p.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + w);
  }
  const trendingTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([tag, w]) => ({ tag, weight: Math.round(w) }));

  const mostDebated = getFeed("most_debated", null).items.slice(0, 3);
  const investigations = pub.filter((p) => p.kind === "investigation").slice(0, 3).map(toCard);

  const needsSources = pub
    .filter((p) => {
      const st = sourceStatusOf(p);
      const flags = d.reactions.filter((r) => r.targetId === p.id && r.type === "needs_sources").length;
      const openClaims = d.claims.filter((c) => c.postId === p.id && c.status === "open").length;
      return st === "none" || flags >= 2 || openClaims > 0;
    })
    .slice(0, 3)
    .map(toCard);

  const commCounts = d.communities
    .filter((c) => c.status === "active")
    .map((c) => ({ slug: c.slug, name: c.name, description: c.description, count: pub.filter((p) => p.communityId === c.id).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const reading = pub
    .filter((p) => p.kind === "article" && p.readingMinutes >= 2)
    .sort((a, b) => qualityPoints(b) - qualityPoints(a))
    .slice(0, 3)
    .map(toCard);

  const events = [...d.events]
    .sort((a, b) => Date.parse(b.updates[0]?.at ?? b.createdAt) - Date.parse(a.updates[0]?.at ?? a.createdAt))
    .slice(0, 3)
    .map((e) => ({ slug: e.slug, title: e.title, status: e.status, lastAt: e.updates[0]?.at ?? e.createdAt, isDemo: e.isDemo }));

  return {
    trendingTags,
    mostDebated,
    investigations,
    needsSources,
    communities: commCounts,
    reading,
    events,
    stats: {
      postsToday: pub.filter((p) => Date.parse(p.publishAt) > dayAgo).length,
      commentsToday: d.comments.filter((c) => Date.parse(c.createdAt) > dayAgo).length,
      sourcesWeek: d.sources.filter((s) => Date.parse(s.createdAt) > weekAgo).length,
      corrections: d.corrections.length,
    },
    dailyQuestion: d.site.dailyQuestion,
  };
}

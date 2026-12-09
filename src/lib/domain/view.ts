import "server-only";
import { db } from "../db/store";
import type { Comment, Database, Nature, Post, PostKind, ReactionType, Role, User } from "../db/types";
import { anonTag } from "./anon";

/**
 * Proyecciones PÚBLICAS de los datos. Todo lo que llega al navegador pasa por
 * aquí: nunca se envía authorId, email ni datos internos. Esta capa es la que
 * garantiza el anonimato público.
 */

export interface PublicAuthor {
  mode: "profile" | "pseudonym" | "anonymous" | "deleted";
  name: string;
  handle?: string;
  href?: string;
  tag?: string;
  isOp?: boolean;
  role?: Role;
  isDemo?: boolean;
  avatarUrl?: string;
  credibility?: number;
}

export type SourceStatus = "sourced" | "partial" | "none" | "contested" | "notRequired";

export interface PostCard {
  id: string;
  slug: string;
  kind: PostKind;
  title: string;
  subtitle?: string;
  excerpt: string;
  coverUrl?: string;
  nature: Nature;
  tags: string[];
  community: { slug: string; name: string };
  author: PublicAuthor;
  publishAt: string;
  updatedAt: string;
  readingMinutes: number;
  wordCount: number;
  counts: { comments: number; sources: number; counterpoints: number; reactions: Partial<Record<ReactionType, number>>; votes: number };
  sourceStatus: SourceStatus;
  sensitive?: string;
  isDemo: boolean;
  status: Post["status"];
  event?: { slug: string; title: string };
  counterpointOf?: { slug: string; title: string };
  hasContextNote: boolean;
  why?: import("./feed").WhyCode[];
}

const userCache = new WeakMap<Database, Map<string, User>>();
export function userById(id: string): User | undefined {
  const d = db();
  let m = userCache.get(d);
  if (!m || m.size !== d.users.length) {
    m = new Map(d.users.map((u) => [u.id, u]));
    userCache.set(d, m);
  }
  return m.get(id);
}

export function credibilityScore(userId: string): number {
  return db().reputationEvents.filter((e) => e.userId === userId).reduce((a, e) => a + e.delta, 0);
}

export { credibilityLevel } from "./credibility-level";

export function authorOfPost(p: Post): PublicAuthor {
  if (p.identityMode === "anonymous") {
    return { mode: "anonymous", name: "Anonymous", tag: anonTag(p.authorId, p.id), isOp: true };
  }
  if (p.identityMode === "pseudonym" && p.pseudonymId) {
    const ps = db().pseudonyms.find((x) => x.id === p.pseudonymId);
    if (ps) return { mode: "pseudonym", name: ps.displayName, handle: ps.handle, href: `/u/~${ps.handle}`, isDemo: p.isDemo };
  }
  const u = userById(p.authorId);
  if (!u || u.status === "deleted") return { mode: "deleted", name: "[eliminado]" };
  return {
    mode: "profile",
    name: u.displayName,
    handle: u.handle,
    href: `/u/${u.handle}`,
    role: u.role,
    isDemo: u.isDemo,
    avatarUrl: u.avatarUrl,
    credibility: credibilityScore(u.id),
  };
}

export function authorOfComment(c: Comment, post: Post): PublicAuthor {
  if (c.identityMode === "anonymous") {
    // El distintivo OP solo se muestra si la publicación también es anónima;
    // de lo contrario revelaría la identidad del autor de la publicación.
    const isOp = post.identityMode === "anonymous" && post.authorId === c.authorId;
    return { mode: "anonymous", name: "Anonymous", tag: anonTag(c.authorId, post.id), isOp };
  }
  if (c.identityMode === "pseudonym" && c.pseudonymId) {
    const ps = db().pseudonyms.find((x) => x.id === c.pseudonymId);
    if (ps) return { mode: "pseudonym", name: ps.displayName, handle: ps.handle, href: `/u/~${ps.handle}` };
  }
  const u = userById(c.authorId);
  if (!u || u.status === "deleted") return { mode: "deleted", name: "[eliminado]" };
  return { mode: "profile", name: u.displayName, handle: u.handle, href: `/u/${u.handle}`, role: u.role, isDemo: u.isDemo, avatarUrl: u.avatarUrl };
}

const OPINION_NATURES: Nature[] = ["opinion", "satire", "testimony", "hypothesis"];

export function sourceStatusOf(p: Post): SourceStatus {
  const sources = db().sources.filter((s) => s.postId === p.id);
  if (sources.length === 0) return OPINION_NATURES.includes(p.nature) || p.kind === "question" || p.kind === "poll" ? "notRequired" : "none";
  const challenges = sources.filter((s) => s.stance === "challenges").length;
  const supports = sources.filter((s) => s.stance === "supports").length;
  if (challenges > 0 && challenges >= supports) return "contested";
  const strong = sources.filter((s) => !["unverified", "opinion"].includes(s.type)).length;
  return strong === 0 ? "partial" : "sourced";
}

export function isPublic(p: Post, now = Date.now()) {
  return p.status === "published" && Date.parse(p.publishAt) <= now;
}

export function toCard(p: Post): PostCard {
  const d = db();
  const community = d.communities.find((c) => c.id === p.communityId);
  const reactions: Partial<Record<ReactionType, number>> = {};
  for (const r of d.reactions) if (r.targetType === "post" && r.targetId === p.id) reactions[r.type] = (reactions[r.type] ?? 0) + 1;
  const ev = p.eventId ? d.events.find((e) => e.id === p.eventId) : undefined;
  const parent = p.counterpointOf ? d.posts.find((x) => x.id === p.counterpointOf) : undefined;
  return {
    id: p.id,
    slug: p.slug,
    kind: p.kind,
    title: p.title,
    subtitle: p.subtitle,
    excerpt: p.excerpt,
    coverUrl: p.coverUrl,
    nature: p.nature,
    tags: p.tags,
    community: { slug: community?.slug ?? "random", name: community?.name ?? "Random" },
    author: authorOfPost(p),
    publishAt: p.publishAt,
    updatedAt: p.updatedAt,
    readingMinutes: p.readingMinutes,
    wordCount: p.wordCount,
    counts: {
      comments: d.comments.filter((c) => c.postId === p.id && c.status === "visible").length,
      sources: d.sources.filter((s) => s.postId === p.id).length,
      counterpoints: d.posts.filter((x) => x.counterpointOf === p.id && isPublic(x)).length,
      reactions,
      votes: p.kind === "poll" ? d.pollVotes.filter((v) => v.postId === p.id).length : 0,
    },
    sourceStatus: sourceStatusOf(p),
    sensitive: p.sensitive,
    isDemo: p.isDemo,
    status: p.status,
    event: ev ? { slug: ev.slug, title: ev.title } : undefined,
    counterpointOf: parent ? { slug: parent.slug, title: parent.title } : undefined,
    hasContextNote: !!p.contextNote,
  };
}

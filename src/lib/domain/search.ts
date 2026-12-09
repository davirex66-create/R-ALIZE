import "server-only";
import { db } from "../db/store";
import type { PostKind } from "../db/types";
import { htmlToText } from "../util";
import { authorOfComment, isPublic, sourceStatusOf, toCard, type PostCard, type SourceStatus } from "./view";

export type SearchType = "all" | PostKind | "users" | "communities" | "tags" | "comments" | "sources";

export interface SearchParams {
  q: string;
  type?: SearchType;
  date?: "any" | "day" | "week" | "month" | "year";
  community?: string;
  author?: string;
  lang?: "es" | "en";
  sourceStatus?: SourceStatus;
  sort?: "relevance" | "newest";
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function tokens(q: string) {
  return norm(q)
    .split(/[^a-z0-9#@_-]+/)
    .filter((t) => t.length > 1);
}

function scoreText(fields: [string, number][], toks: string[], phrase: string): number {
  let s = 0;
  for (const [text, w] of fields) {
    const n = norm(text);
    if (phrase.length > 3 && n.includes(phrase)) s += w * 3;
    for (const t of toks) if (n.includes(t)) s += w;
  }
  return s;
}

const RANGES = { any: Infinity, day: 1, week: 7, month: 31, year: 366 } as const;

/** Índice de texto plano por publicación (se recalcula si cambia updatedAt). */
const textCache = new Map<string, { at: string; text: string }>();
function postText(id: string, updatedAt: string, html: string) {
  const c = textCache.get(id);
  if (c && c.at === updatedAt) return c.text;
  const text = htmlToText(html);
  textCache.set(id, { at: updatedAt, text });
  return text;
}

export function search(params: SearchParams) {
  const d = db();
  const toks = tokens(params.q);
  const phrase = norm(params.q.trim());
  const type = params.type ?? "all";
  const now = Date.now();
  const maxAge = RANGES[params.date ?? "any"] * 86_400_000;
  const empty = toks.length === 0;

  const community = params.community ? d.communities.find((c) => c.slug === params.community) : undefined;
  const authorUser = params.author ? d.users.find((u) => u.handle.toLowerCase() === params.author!.toLowerCase().replace(/^@/, "")) : undefined;

  const wantsPosts = type === "all" || (type !== "users" && type !== "communities" && type !== "tags" && type !== "comments" && type !== "sources");
  let posts: (PostCard & { _score: number })[] = [];
  if (wantsPosts && !empty) {
    posts = d.posts
      .filter(
        (p) =>
          isPublic(p, now) &&
          (type === "all" || p.kind === type) &&
          now - Date.parse(p.publishAt) <= maxAge &&
          (!community || p.communityId === community.id) &&
          (!params.author || (authorUser && p.authorId === authorUser.id && p.identityMode === "profile")) &&
          (!params.lang || p.lang === params.lang) &&
          (!params.sourceStatus || sourceStatusOf(p) === params.sourceStatus),
      )
      .map((p) => {
        const s = scoreText(
          [
            [p.title, 6],
            [p.tags.join(" "), 4],
            [p.subtitle ?? "", 2],
            [postText(p.id, p.updatedAt, p.body), 1],
          ],
          toks,
          phrase,
        );
        return { p, s };
      })
      .filter((x) => x.s > 0)
      .sort((a, b) => (params.sort === "newest" ? Date.parse(b.p.publishAt) - Date.parse(a.p.publishAt) : b.s - a.s))
      .slice(0, 40)
      .map(({ p, s }) => ({ ...toCard(p), _score: s }));
  }

  const users =
    (type === "all" || type === "users") && !empty
      ? d.users
          .filter((u) => u.status !== "deleted" && scoreText([[u.handle, 3], [u.displayName, 3], [u.bio, 1]], toks, phrase) > 0)
          .slice(0, 10)
          .map((u) => ({ handle: u.handle, displayName: u.displayName, bio: u.bio, isDemo: u.isDemo, href: `/u/${u.handle}` }))
          .concat(
            d.pseudonyms
              .filter((p) => scoreText([[p.handle, 3], [p.displayName, 3]], toks, phrase) > 0)
              .map((p) => ({ handle: "~" + p.handle, displayName: p.displayName, bio: p.bio, isDemo: true, href: `/u/~${p.handle}` })),
          )
      : [];

  const communities =
    (type === "all" || type === "communities") && !empty
      ? d.communities
          .filter((c) => c.status === "active" && scoreText([[c.slug, 4], [c.name, 3], [c.description.es + " " + c.description.en, 1]], toks, phrase) > 0)
          .slice(0, 10)
          .map((c) => ({ slug: c.slug, name: c.name, description: c.description }))
      : [];

  const tagSet = new Map<string, number>();
  if ((type === "all" || type === "tags") && !empty) {
    for (const p of d.posts) if (isPublic(p, now)) for (const t of p.tags) if (toks.some((k) => norm(t).includes(k))) tagSet.set(t, (tagSet.get(t) ?? 0) + 1);
  }
  const tags = [...tagSet.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([tag, count]) => ({ tag, count }));

  const comments =
    (type === "all" || type === "comments") && !empty
      ? d.comments
          .filter((c) => c.status === "visible" && scoreText([[c.body, 1]], toks, phrase) > 0)
          .map((c) => {
            const post = d.posts.find((p) => p.id === c.postId);
            return post && isPublic(post, now) ? { id: c.id, body: c.body.slice(0, 240), kind: c.kind, createdAt: c.createdAt, author: authorOfComment(c, post), post: { slug: post.slug, title: post.title } } : null;
          })
          .filter((x): x is NonNullable<typeof x> => !!x)
          .slice(0, 15)
      : [];

  const sources =
    (type === "all" || type === "sources") && !empty
      ? d.sources
          .filter((s) => scoreText([[s.title, 3], [s.author ?? "", 2], [s.claim, 1], [s.relevance, 1]], toks, phrase) > 0)
          .map((s) => {
            const post = d.posts.find((p) => p.id === s.postId);
            return post && isPublic(post, now) ? { id: s.id, title: s.title, author: s.author, date: s.date, type: s.type, url: s.url, claim: s.claim, post: { slug: post.slug, title: post.title } } : null;
          })
          .filter((x): x is NonNullable<typeof x> => !!x)
          .slice(0, 15)
      : [];

  return { posts, users, communities, tags, comments, sources, total: posts.length + users.length + communities.length + tags.length + comments.length + sources.length };
}

export function suggestions(): string[] {
  const d = db();
  const counts = new Map<string, number>();
  for (const p of d.posts) if (isPublic(p)) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
}

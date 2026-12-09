import "server-only";
import { db } from "./db/store";
import type { User } from "./db/types";
import type { Dict } from "./i18n/es";
import { isPublic } from "./domain/view";

export function composerContext(user: User, t: Dict) {
  const d = db();
  return {
    communities: d.communities.filter((c) => c.status === "active").map((c) => ({ slug: c.slug, name: c.name })),
    identities: [
      { value: "profile", label: `${t.identity.profile} (@${user.handle})` },
      ...d.pseudonyms.filter((p) => p.ownerId === user.id).map((p) => ({ value: `pseudonym:${p.id}`, label: `${t.identity.pseudonym}: ~${p.handle}` })),
      { value: "anonymous", label: t.identity.anonymous },
    ],
    events: d.events.map((e) => ({ id: e.id, title: e.title })),
  };
}

export function counterpointTarget(id?: string) {
  if (!id) return undefined;
  const p = db().posts.find((x) => x.id === id);
  return p && isPublic(p) ? { id: p.id, title: p.title, slug: p.slug, communitySlug: db().communities.find((c) => c.id === p.communityId)?.slug } : undefined;
}

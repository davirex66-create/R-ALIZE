import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/store";

/** Portabilidad de datos (RGPD art. 15 y 20). Solo el propio usuario autenticado. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const d = db();
  const convIds = new Set(d.conversations.filter((c) => c.participantIds.includes(user.id)).map((c) => c.id));
  const { passwordHash: _ph, totpSecret: _ts, ...profile } = user;
  void _ph;
  void _ts;
  const data = {
    exportedAt: new Date().toISOString(),
    notice: "Exportación de tus datos personales en RƎALIZE. Incluye el contenido publicado con cualquier identidad (perfil, seudónimo o anónimo).",
    profile,
    settings: d.settings.find((s) => s.userId === user.id),
    pseudonyms: d.pseudonyms.filter((p) => p.ownerId === user.id),
    posts: d.posts.filter((p) => p.authorId === user.id),
    comments: d.comments.filter((c) => c.authorId === user.id),
    reactions: d.reactions.filter((r) => r.userId === user.id),
    sourcesAdded: d.sources.filter((s) => s.addedBy === user.id),
    claimsRaised: d.claims.filter((c) => c.raisedBy === user.id),
    bookmarks: d.bookmarks.filter((b) => b.userId === user.id),
    following: d.follows.filter((f) => f.followerId === user.id),
    followers: d.follows.filter((f) => f.followeeId === user.id).length,
    pollVotes: d.pollVotes.filter((v) => v.userId === user.id),
    messages: d.messages.filter((m) => convIds.has(m.conversationId)),
    notifications: d.notifications.filter((n) => n.userId === user.id),
    reports: d.reports.filter((r) => r.reporterId === user.id),
    moderationActionsAffectingYou: d.moderationActions.filter((a) => a.affectedUserId === user.id),
    appeals: d.appeals.filter((a) => a.userId === user.id),
    reputationEvents: d.reputationEvents.filter((e) => e.userId === user.id),
  };
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="realize-${user.handle}-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

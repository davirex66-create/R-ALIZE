import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { Comment, Post, Source } from "@/lib/db/types";
import type { Dict } from "@/lib/i18n/es";
import { fmtDate, fmtDateTime, relTime } from "@/lib/format";
import type { PostCard } from "@/lib/domain/view";
import { votePollAction } from "@/app/actions/posts";
import { resolveClaimAction } from "@/app/actions/social";
import { AddSourceForm, ClaimForm, CorrectionForm, InvestigationForm } from "./PostForms";
import { SubmitButton } from "../forms/Form";

type Loc = "es" | "en";

export function SectionTitle({ id, children, count }: { id?: string; children: React.ReactNode; count?: number }) {
  return (
    <h2 id={id} className="scroll-mt-16 border-t-[3px] border-fg pt-3 font-display text-xl font-bold uppercase">
      {children} {count !== undefined && <span className="font-mono text-sm font-normal text-fg-3">({count})</span>}
    </h2>
  );
}

const STANCE_CLS = { supports: "text-ok", challenges: "text-accent", context: "text-fg-2" } as const;

export function SourceItem({ s, t }: { s: Source; t: Dict }) {
  return (
    <li className="grid grid-cols-[auto_1fr] gap-x-3 py-3">
      <span className={`pt-0.5 font-mono text-[0.625rem] uppercase ${STANCE_CLS[s.stance]}`}>{t.sourceStance[s.stance]}</span>
      <div className="min-w-0">
        <p className="font-semibold leading-snug">
          {s.url ? (
            <a href={s.url} target="_blank" rel="nofollow noopener noreferrer" className="underline decoration-line-strong underline-offset-2 hover:decoration-fg">
              {s.title} <ExternalLink size={12} className="inline" aria-hidden="true" />
            </a>
          ) : (
            s.title
          )}
        </p>
        <p className="meta mt-0.5">
          {[s.author, s.date].filter(Boolean).join(" · ")} · <span className="text-fg-2">{t.sourceType[s.type]}</span>
        </p>
        {s.claim && (
          <p className="mt-1 text-[0.875rem]">
            <span className="text-fg-3">↳ </span>
            {s.claim}
          </p>
        )}
        {s.relevance && <p className="mt-0.5 text-[0.8125rem] text-fg-2">{s.relevance}</p>}
      </div>
    </li>
  );
}

export function SourcesSection({ post, sources, t, loggedIn }: { post: Post; sources: Source[]; t: Dict; loggedIn: boolean }) {
  return (
    <section aria-labelledby="sources" className="space-y-3">
      <SectionTitle id="sources" count={sources.length}>
        {t.post.references}
      </SectionTitle>
      {sources.length ? (
        <ol className="divide-y divide-line">
          {sources.map((s) => (
            <SourceItem key={s.id} s={s} t={t} />
          ))}
        </ol>
      ) : (
        <p className="font-serif text-fg-2">{t.post.noSources}</p>
      )}
      <AddSourceForm postId={post.id} loggedIn={loggedIn} />
    </section>
  );
}

export function CorrectionsSection({ post, corrections, versions, t, locale, isAuthor }: { post: Post; corrections: { id: string; text: string; createdAt: string }[]; versions: { id: string; note: string; createdAt: string }[]; t: Dict; locale: Loc; isAuthor: boolean }) {
  return (
    <section aria-labelledby="corrections" className="space-y-3">
      <SectionTitle id="corrections" count={corrections.length}>
        {t.post.corrections}
      </SectionTitle>
      {corrections.length ? (
        <ol className="space-y-3">
          {corrections.map((c) => (
            <li key={c.id} className="border-l-2 border-accent pl-3">
              <time className="meta" dateTime={c.createdAt}>
                {fmtDateTime(c.createdAt, locale)}
              </time>
              <p className="mt-0.5 text-[0.9375rem]">{c.text}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-fg-2">{t.post.noCorrections}</p>
      )}
      <details>
        <summary className="cursor-pointer font-mono text-[0.75rem] text-fg-2 hover:text-fg">
          {t.post.versions} ({versions.length})
        </summary>
        <ol className="mt-2 space-y-1 border-l border-line pl-3 text-[0.8125rem]">
          {versions.map((v) => (
            <li key={v.id}>
              <span className="meta">{fmtDateTime(v.createdAt, locale)}</span> — {v.note}
            </li>
          ))}
        </ol>
      </details>
      {isAuthor && <CorrectionForm postId={post.id} />}
    </section>
  );
}

export function OtherSide({
  post,
  counterpoints,
  challenging,
  claims,
  against,
  t,
  locale,
  loggedIn,
  isAuthor,
}: {
  post: Post;
  counterpoints: PostCard[];
  challenging: Source[];
  claims: { id: string; quote: string; question: string; status: string; createdAt: string }[];
  against: Comment[];
  t: Dict;
  locale: Loc;
  loggedIn: boolean;
  isAuthor: boolean;
}) {
  const empty = !counterpoints.length && !challenging.length && !claims.length && !against.length;
  return (
    <section aria-labelledby="other-side" className="border border-line-strong bg-bg-2 p-4 sm:p-6">
      <p className="font-mono text-[0.625rem] uppercase tracking-[0.25em] text-accent">↔ {t.post.theOtherSide}</p>
      <h2 id="other-side" className="mt-1 scroll-mt-16 font-display text-[1.75rem] font-bold uppercase leading-none tracking-tight">
        {t.post.theOtherSide}
      </h2>
      <p className="mt-2 text-[0.875rem] text-fg-2">{t.post.otherSideIntro}</p>

      {empty && <p className="mt-4 font-serif text-fg-2">{t.post.otherSideEmpty}</p>}

      {counterpoints.length > 0 && (
        <div className="mt-5">
          <h3 className="kicker">{t.post.counterpoints}</h3>
          <ul className="mt-2 divide-y divide-line">
            {counterpoints.map((c) => (
              <li key={c.id} className="py-2.5">
                <Link href={`/p/${c.slug}`} className="font-display text-lg font-bold leading-tight hover:underline">
                  {c.title}
                </Link>
                <p className="meta mt-0.5">
                  {c.author.mode === "anonymous" ? `Anonymous #${c.author.tag}` : c.author.name} · {relTime(c.publishAt, locale)} · {t.nature[c.nature]}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {challenging.length > 0 && (
        <div className="mt-5">
          <h3 className="kicker">{t.post.challengingEvidence}</h3>
          <ol className="divide-y divide-line">
            {challenging.map((s) => (
              <SourceItem key={s.id} s={s} t={t} />
            ))}
          </ol>
        </div>
      )}

      {claims.length > 0 && (
        <div className="mt-5">
          <h3 className="kicker">{t.post.openClaims}</h3>
          <ul className="mt-2 space-y-3">
            {claims.map((c) => (
              <li key={c.id} className={`border-l-2 pl-3 ${c.status === "open" ? "border-accent" : "border-ok"}`}>
                <q className="font-serif italic">{c.quote}</q>
                <p className="mt-0.5 text-[0.875rem] text-fg-2">{c.question}</p>
                <p className="meta mt-0.5">
                  {c.status === "open" ? "● abierta / open" : "✓ respondida / addressed"} · {fmtDate(c.createdAt, locale)}
                </p>
                {isAuthor && c.status === "open" && (
                  <form action={resolveClaimAction} className="mt-1">
                    <input type="hidden" name="claimId" value={c.id} />
                    <SubmitButton className="btn btn-sm">✓</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {against.length > 0 && (
        <div className="mt-5">
          <h3 className="kicker">{t.post.contrary}</h3>
          <ul className="mt-2 space-y-2">
            {against.map((c) => (
              <li key={c.id} className="text-[0.875rem]">
                <a href={`#c-${c.id}`} className="hover:underline">
                  “{c.body.length > 180 ? c.body.slice(0, 180) + "…" : c.body}”
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={loggedIn ? `/publish?kind=counterpoint&of=${post.id}` : "/login"} className="btn btn-sm btn-primary">
          {t.post.writeCounterpoint}
        </Link>
        <ClaimForm postId={post.id} loggedIn={loggedIn} />
      </div>
    </section>
  );
}

/** Mapa de argumentos: estructura lógica del debate sin reducirlo a dos bandos. */
export function ArgumentMap({ claim, comments, t }: { claim: string; comments: Comment[]; t: Dict }) {
  const visible = comments.filter((c) => c.status === "visible");
  const roots = (stance: "for" | "against" | "alternative") => visible.filter((c) => c.stance === stance && (!c.parentId || visible.find((p) => p.id === c.parentId)?.stance !== c.stance) && !c.parentId);
  const replies = (id: string) => visible.filter((c) => c.parentId === id);
  const questions = visible.filter((c) => c.kind === "question");
  const evidence = visible.filter((c) => c.kind === "evidence");
  const col = (stance: "for" | "against" | "alternative", accent: string) => (
    <div className="min-w-0">
      <h3 className={`border-b-2 pb-1 font-display text-[0.8125rem] font-bold uppercase ${accent}`}>
        {t.stance[stance]} <span className="font-mono font-normal text-fg-3">({roots(stance).length})</span>
      </h3>
      <ul className="mt-2 space-y-3">
        {roots(stance).map((a) => (
          <li key={a.id} className="text-[0.875rem]">
            <a href={`#c-${a.id}`} className="block border border-line bg-bg p-2.5 leading-snug hover:border-fg-2">
              <span className="mb-1 block font-mono text-[0.625rem] uppercase text-fg-3">{t.commentKind[a.kind]}</span>
              {a.body.length > 220 ? a.body.slice(0, 220) + "…" : a.body}
            </a>
            {replies(a.id).map((r) => (
              <a key={r.id} href={`#c-${r.id}`} className="ml-3 mt-1 block border-l-2 border-accent py-1 pl-2 text-[0.8125rem] text-fg-2 hover:text-fg">
                <span className="font-mono text-[0.625rem] uppercase text-accent">↳ {t.commentKind[r.kind]}</span> {r.body.length > 140 ? r.body.slice(0, 140) + "…" : r.body}
              </a>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section aria-labelledby="argument-map" className="not-prose my-8">
      <p className="kicker kicker-accent">{t.post.argumentMap}</p>
      <div id="argument-map" className="mt-2 border-2 border-fg p-4 text-center font-display text-xl font-bold leading-tight">
        <span className="block font-mono text-[0.625rem] font-normal uppercase tracking-[0.2em] text-fg-3">{t.post.debateClaim}</span>
        {claim}
      </div>
      <div className="mx-auto h-5 w-px bg-fg" aria-hidden="true" />
      <div className="grid gap-4 md:grid-cols-3">
        {col("for", "border-ok")}
        {col("against", "border-accent")}
        {col("alternative", "border-fg-2")}
      </div>
      {(evidence.length > 0 || questions.length > 0) && (
        <div className="mt-4 grid gap-4 border-t border-line pt-3 text-[0.8125rem] md:grid-cols-2">
          <div>
            <h4 className="kicker">{t.commentKind.evidence}</h4>
            <ul className="mt-1 space-y-1">
              {evidence.map((e) => (
                <li key={e.id}>
                  <a href={`#c-${e.id}`} className="hover:underline">
                    — {e.body.slice(0, 140)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="kicker">{t.commentKind.question}</h4>
            <ul className="mt-1 space-y-1">
              {questions.map((q) => (
                <li key={q.id}>
                  <a href={`#c-${q.id}`} className="hover:underline">
                    ? {q.body.slice(0, 140)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

export function InvestigationView({ post, updates, t, locale, isAuthor }: { post: Post; updates: { id: string; text: string; createdAt: string }[]; t: Dict; locale: Loc; isAuthor: boolean }) {
  const inv = post.investigation!;
  const L = t.post.investigation;
  const List = ({ title, items, mark }: { title: string; items: string[]; mark: string }) => (
    <div>
      <h3 className="kicker">{title}</h3>
      {items.length ? (
        <ul className="mt-2 space-y-2 text-[0.9375rem]">
          {items.map((x, i) => (
            <li key={i} className="flex gap-2">
              <span className="font-mono text-accent" aria-hidden="true">
                {mark}
              </span>
              <span>{x}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-fg-3">—</p>
      )}
    </div>
  );
  return (
    <section className="my-8 space-y-8" aria-label={t.kind.investigation}>
      <div className="grid gap-px bg-line sm:grid-cols-2">
        <div className="bg-bg p-4">
          <h3 className="kicker kicker-accent">{L.hypothesis}</h3>
          <p className="mt-2 font-serif text-lg leading-snug">{inv.hypothesis}</p>
        </div>
        <div className="bg-bg p-4">
          <h3 className="kicker">{L.context}</h3>
          <p className="mt-2 text-[0.9375rem] text-fg-2">{inv.context}</p>
        </div>
      </div>
      <div>
        <h3 className="kicker">{L.timeline}</h3>
        <ol className="relative mt-3 space-y-4 border-l-2 border-fg pl-5">
          {inv.timeline.map((e) => (
            <li key={e.id} className="relative">
              <span className="absolute -left-[1.6rem] top-1 h-2.5 w-2.5 bg-accent" aria-hidden="true" />
              <time className="font-mono text-[0.75rem] text-fg-2">{e.date}</time>
              <p className="text-[0.9375rem]">{e.text}</p>
              {e.sourceUrl && (
                <a href={e.sourceUrl} target="_blank" rel="nofollow noopener noreferrer" className="font-mono text-[0.75rem] underline">
                  {e.sourceUrl}
                </a>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <List title={L.findings} items={inv.findings} mark="✓" />
        <List title={L.contradictions} items={inv.contradictions} mark="≠" />
        <List title={L.openQuestions} items={inv.openQuestions} mark="?" />
        <div>
          <h3 className="kicker">{L.documents}</h3>
          {inv.documents.length ? (
            <ul className="mt-2 space-y-1 text-[0.9375rem]">
              {inv.documents.map((d) => (
                <li key={d.id}>
                  <a href={d.url} target="_blank" rel="nofollow noopener noreferrer" className="underline">
                    {d.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-fg-3">—</p>
          )}
        </div>
      </div>
      <div className="border-2 border-fg p-4">
        <h3 className="kicker kicker-accent">{L.provisional}</h3>
        <p className="mt-2 font-serif text-lg leading-snug">{inv.provisional || "—"}</p>
      </div>
      <div>
        <h3 className="kicker">{L.updates}</h3>
        <ol className="mt-2 divide-y divide-line text-[0.875rem]">
          {[...updates].reverse().map((u) => (
            <li key={u.id} className="py-2">
              <time className="meta">{fmtDateTime(u.createdAt, locale)}</time>
              <p>{u.text}</p>
            </li>
          ))}
        </ol>
      </div>
      {isAuthor && <InvestigationForm postId={post.id} />}
    </section>
  );
}

export function PollView({ post, votes, myVote, t, loggedIn }: { post: Post; votes: Record<string, number>; myVote?: string; t: Dict; loggedIn: boolean }) {
  const total = Object.values(votes).reduce((a, b) => a + b, 0);
  const closed = !!post.poll?.closesAt && Date.parse(post.poll.closesAt) < Date.now();
  const showResults = !!myVote || closed || !loggedIn;
  return (
    <section className="my-6 border border-line p-4" aria-label={t.kind.poll}>
      <ul className="space-y-2">
        {post.poll!.options.map((o) => {
          const n = votes[o.id] ?? 0;
          const pct = total ? Math.round((n / total) * 100) : 0;
          return (
            <li key={o.id}>
              {showResults ? (
                <div className="relative border border-line px-3 py-2">
                  <div className={`absolute inset-y-0 left-0 ${myVote === o.id ? "bg-accent/30" : "bg-fg/10"}`} style={{ width: `${pct}%` }} aria-hidden="true" />
                  <div className="relative flex justify-between gap-3 text-[0.9375rem]">
                    <span>
                      {o.label} {myVote === o.id && <span className="font-mono text-[0.6875rem] text-accent">· {t.post.youVoted}</span>}
                    </span>
                    <span className="font-mono">
                      {pct}% <span className="text-fg-3">({n})</span>
                    </span>
                  </div>
                </div>
              ) : (
                <form action={votePollAction}>
                  <input type="hidden" name="postId" value={post.id} />
                  <input type="hidden" name="optionId" value={o.id} />
                  <button className="w-full border border-line px-3 py-2 text-left text-[0.9375rem] hover:border-fg">{o.label}</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      <p className="meta mt-3">
        {total} {t.post.votes} {!loggedIn && <Link href="/login" className="underline">· {t.post.vote}</Link>}
      </p>
      <p className="mt-2 border-l-2 border-warn pl-2 text-[0.75rem] text-fg-2">{t.post.pollDisclaimer}</p>
    </section>
  );
}

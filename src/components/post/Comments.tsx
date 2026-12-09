"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { addCommentAction, deleteCommentAction, editCommentAction } from "@/app/actions/social";
import { COMMENT_KINDS, type CommentKind, type ReactionType, type Stance } from "@/lib/db/types";
import type { PublicAuthor } from "@/lib/domain/view";
import { AuthorName, Avatar } from "../ui/Author";
import { FormMessage, SubmitButton } from "../forms/Form";
import { useI18n } from "../I18nProvider";
import { ReactionBar } from "./ReactionBar";
import { ReportForm } from "./PostForms";
import { BookmarkButton } from "./PostActions";

export interface CommentView {
  id: string;
  parentId?: string;
  author: PublicAuthor;
  body: string;
  kind: CommentKind;
  stance?: Stance;
  quote?: string;
  sourceUrl?: string;
  createdAt: string;
  when: string;
  edits: { body: string; at: string }[];
  status: "visible" | "hidden" | "deleted";
  hiddenReason?: string;
  counts: Partial<Record<ReactionType, number>>;
  mine: ReactionType[];
  isMine: boolean;
  saved: boolean;
  score: number;
}

export interface IdentityOption {
  value: string; // "profile" | "anonymous" | "pseudonym:<id>"
  label: string;
}

type Sort = "relevance" | "newest" | "oldest";

const KIND_STYLE: Record<CommentKind, string> = {
  argument: "border-fg-2 text-fg",
  counterargument: "border-accent text-accent",
  evidence: "border-ok text-ok",
  question: "border-warn text-warn",
  correction: "border-accent text-accent",
  opinion: "border-line text-fg-2",
};

function IdentitySelect({ options, id }: { options: IdentityOption[]; id: string }) {
  const { t } = useI18n();
  const [v, setV] = useState(options[0]?.value ?? "profile");
  const mode = v.startsWith("pseudonym:") ? "pseudonym" : v;
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {t.identity.label}
      </label>
      <select id={id} className="input !min-h-8 !w-auto !py-1 text-[0.75rem]" value={v} onChange={(e) => setV(e.target.value)} title={mode === "anonymous" ? t.identity.anonHelp : undefined}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <input type="hidden" name="identityMode" value={mode} />
      <input type="hidden" name="pseudonymId" value={v.startsWith("pseudonym:") ? v.slice(10) : ""} />
    </>
  );
}

export function CommentForm({ postId, parentId, isDebate, identities, onDone, autoFocus = false }: { postId: string; parentId?: string; isDebate: boolean; identities: IdentityOption[]; onDone?: () => void; autoFocus?: boolean }) {
  const { t } = useI18n();
  const [state, action] = useActionState(addCommentAction, null);
  const [extra, setExtra] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const uid = parentId ?? "root";
  useEffect(() => {
    if (state?.ok) {
      ref.current?.reset();
      setExtra(false);
      onDone?.();
    }
  }, [state, onDone]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="postId" value={postId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <label htmlFor={`cbody-${uid}`} className="sr-only">
        {t.comments.placeholder}
      </label>
      <textarea id={`cbody-${uid}`} name="body" className="input !min-h-20" placeholder={t.comments.placeholder} required maxLength={5000} autoFocus={autoFocus} />
      {state?.fieldErrors?.body && <p className="field-error">{state.fieldErrors.body}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`ckind-${uid}`} className="sr-only">
          {t.comments.kindLabel}
        </label>
        <select id={`ckind-${uid}`} name="kind" className="input !min-h-8 !w-auto !py-1 text-[0.75rem]" defaultValue={parentId ? "counterargument" : "argument"}>
          {COMMENT_KINDS.map((k) => (
            <option key={k} value={k}>
              {t.commentKind[k]}
            </option>
          ))}
        </select>
        {isDebate && (
          <>
            <label htmlFor={`cstance-${uid}`} className="sr-only">
              {t.comments.stanceLabel}
            </label>
            <select id={`cstance-${uid}`} name="stance" className="input !min-h-8 !w-auto !py-1 text-[0.75rem]" defaultValue="">
              <option value="">{t.comments.stanceLabel}: —</option>
              <option value="for">{t.stance.for}</option>
              <option value="against">{t.stance.against}</option>
              <option value="alternative">{t.stance.alternative}</option>
            </select>
          </>
        )}
        <IdentitySelect options={identities} id={`cid-${uid}`} />
        <button type="button" className="font-mono text-[0.6875rem] text-fg-3 underline hover:text-fg" onClick={() => setExtra(!extra)} aria-expanded={extra}>
          + {t.comments.quoteLabel} / {t.comments.sourceLabel}
        </button>
        <div className="ml-auto">
          <SubmitButton className="btn btn-sm btn-primary">{t.comments.post}</SubmitButton>
        </div>
      </div>
      {extra && (
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor={`cquote-${uid}`}>
              {t.comments.quoteLabel}
            </label>
            <input id={`cquote-${uid}`} name="quote" className="input italic" maxLength={500} />
            {state?.fieldErrors?.quote && <p className="field-error">{state.fieldErrors.quote}</p>}
          </div>
          <div>
            <label className="field-label" htmlFor={`csrc-${uid}`}>
              {t.comments.sourceLabel}
            </label>
            <input id={`csrc-${uid}`} name="sourceUrl" type="url" className="input" placeholder="https://" />
          </div>
        </div>
      )}
      {state?.fieldErrors?.identityMode && <p className="field-error">{state.fieldErrors.identityMode}</p>}
      <FormMessage state={state?.ok ? null : state} />
    </form>
  );
}

function EditForm({ c, onDone }: { c: CommentView; onDone: () => void }) {
  const { t } = useI18n();
  const [state, action] = useActionState(editCommentAction, null);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="commentId" value={c.id} />
      <textarea name="body" className="input" defaultValue={c.body} required maxLength={5000} aria-label={t.common.edit} />
      <div className="flex gap-2">
        <SubmitButton className="btn btn-sm btn-primary">{t.common.save}</SubmitButton>
        <button type="button" className="btn btn-sm" onClick={onDone}>
          {t.common.cancel}
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

function CommentNode({ c, childrenOf, ctx, depth }: { c: CommentView; childrenOf: Map<string, CommentView[]>; ctx: Ctx; depth: number }) {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [rate, setRate] = useState(false);
  const kids = childrenOf.get(c.id) ?? [];
  const countAll = (id: string): number => (childrenOf.get(id) ?? []).reduce((a, k) => a + 1 + countAll(k.id), 0);

  return (
    <li id={`c-${c.id}`} className={`${depth > 0 ? "border-l border-line pl-3 sm:pl-5" : ""} scroll-mt-20`}>
      <article className="py-3" aria-label={`${c.author.name}`}>
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button type="button" onClick={() => setCollapsed(!collapsed)} className="font-mono text-[0.6875rem] text-fg-3 hover:text-fg" aria-expanded={!collapsed} aria-label={collapsed ? t.comments.expand : t.comments.collapse}>
            [{collapsed ? "+" : "–"}]
          </button>
          <Avatar author={c.author} size={20} />
          <AuthorName author={c.author} t={t} />
          {c.status === "visible" && <span className={`border px-1.5 font-mono text-[0.625rem] uppercase ${KIND_STYLE[c.kind]}`}>{t.commentKind[c.kind]}</span>}
          {c.stance && c.status === "visible" && <span className="tag !py-0 !text-[0.625rem]">{t.stance[c.stance]}</span>}
          <time dateTime={c.createdAt} className="meta">
            {c.when}
          </time>
          {c.edits.length > 0 && (
            <details className="inline">
              <summary className="cursor-pointer list-none font-mono text-[0.6875rem] text-fg-3 underline [&::-webkit-details-marker]:hidden">({t.comments.edited})</summary>
              <div className="mt-1 border border-line bg-bg-2 p-2 text-[0.8125rem]">
                <p className="kicker mb-1">{t.comments.history}</p>
                <ol className="space-y-1">
                  {c.edits.map((e, i) => (
                    <li key={i} className="text-fg-2">
                      <span className="meta">{e.at.slice(0, 16).replace("T", " ")}</span> — {e.body}
                    </li>
                  ))}
                </ol>
              </div>
            </details>
          )}
          {collapsed && kids.length > 0 && <span className="meta">· {countAll(c.id)} {t.comments.replies}</span>}
        </header>
        {!collapsed && (
          <>
            {c.status === "deleted" ? (
              <p className="mt-1 text-sm italic text-fg-3">{t.comments.deleted}</p>
            ) : c.status === "hidden" ? (
              <p className="mt-1 text-sm italic text-fg-3">
                {t.comments.hiddenByMod} {c.hiddenReason && <span>— {t.common.reason}: {c.hiddenReason}</span>}
              </p>
            ) : editing ? (
              <EditForm c={c} onDone={() => setEditing(false)} />
            ) : (
              <div className="mt-1.5">
                {c.quote && <blockquote className="mb-2 border-l-2 border-accent pl-3 font-serif text-[0.9375rem] italic text-fg-2">«{c.quote}»</blockquote>}
                <p className="whitespace-pre-line text-[0.9375rem] leading-relaxed">
                  {c.body.split(/(@[a-zA-Z0-9_]{3,24})/g).map((part, i) =>
                    /^@[a-zA-Z0-9_]{3,24}$/.test(part) ? (
                      <Link key={i} href={`/u/${part.slice(1)}`} className="text-accent hover:underline">
                        {part}
                      </Link>
                    ) : (
                      part
                    ),
                  )}
                </p>
                {c.sourceUrl && (
                  <p className="mt-1.5 font-mono text-[0.75rem]">
                    ↳{" "}
                    <a href={c.sourceUrl} target="_blank" rel="nofollow ugc noopener noreferrer" className="break-all underline decoration-ok">
                      {c.sourceUrl}
                    </a>
                  </p>
                )}
              </div>
            )}
            {c.status === "visible" && !editing && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                {!ctx.locked && ctx.loggedIn && (
                  <button type="button" className="font-mono text-[0.6875rem] text-fg-2 hover:text-fg" onClick={() => setReplying(!replying)} aria-expanded={replying}>
                    {t.common.reply}
                  </button>
                )}
                <button type="button" className="font-mono text-[0.6875rem] text-fg-2 hover:text-fg" onClick={() => setRate(!rate)} aria-expanded={rate}>
                  {Object.values(c.counts).reduce((a, b) => a + (b ?? 0), 0) || ""} ±
                </button>
                {c.isMine && (
                  <>
                    <button type="button" className="font-mono text-[0.6875rem] text-fg-2 hover:text-fg" onClick={() => setEditing(true)}>
                      {t.common.edit}
                    </button>
                    <form action={deleteCommentAction} onSubmit={(e) => !confirm(t.common.delete + "?") && e.preventDefault()}>
                      <input type="hidden" name="commentId" value={c.id} />
                      <button className="font-mono text-[0.6875rem] text-fg-2 hover:text-accent">{t.common.delete}</button>
                    </form>
                  </>
                )}
                <BookmarkButton targetId={c.id} targetType="comment" saved={c.saved} loggedIn={ctx.loggedIn} label={false} />
                {!c.isMine && <ReportForm targetType="comment" targetId={c.id} loggedIn={ctx.loggedIn} compact />}
              </div>
            )}
            {rate && c.status === "visible" && (
              <div className="mt-2">
                <ReactionBar targetType="comment" targetId={c.id} counts={c.counts} mine={c.mine} loggedIn={ctx.loggedIn} own={c.isMine} />
              </div>
            )}
            {replying && (
              <div className="mt-3">
                <CommentForm postId={ctx.postId} parentId={c.id} isDebate={ctx.isDebate} identities={ctx.identities} onDone={() => setReplying(false)} autoFocus />
              </div>
            )}
            {kids.length > 0 && (
              <ul>
                {kids.map((k) => (
                  <CommentNode key={k.id} c={k} childrenOf={childrenOf} ctx={ctx} depth={depth + 1} />
                ))}
              </ul>
            )}
          </>
        )}
      </article>
    </li>
  );
}

interface Ctx {
  postId: string;
  loggedIn: boolean;
  locked: boolean;
  isDebate: boolean;
  identities: IdentityOption[];
}

export function CommentsSection({ comments, ...ctx }: { comments: CommentView[] } & Ctx) {
  const { t } = useI18n();
  const [sort, setSort] = useState<Sort>("relevance");
  const childrenOf = useMemo(() => {
    const cmp = (a: CommentView, b: CommentView) =>
      sort === "newest" ? b.createdAt.localeCompare(a.createdAt) : sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.score - a.score || a.createdAt.localeCompare(b.createdAt);
    const m = new Map<string, CommentView[]>();
    for (const c of comments) {
      const k = c.parentId ?? "root";
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    for (const [k, v] of m) m.set(k, [...v].sort(cmp));
    return m;
  }, [comments, sort]);
  const roots = childrenOf.get("root") ?? [];

  return (
    <section id="comments" aria-labelledby="comments-title" className="scroll-mt-16">
      <div className="flex flex-wrap items-end justify-between gap-3 border-t-[3px] border-fg pt-3">
        <h2 id="comments-title" className="font-display text-xl font-bold uppercase">
          {t.comments.title} <span className="font-mono text-sm font-normal text-fg-3">({comments.filter((c) => c.status === "visible").length})</span>
        </h2>
        <label className="flex items-center gap-2 text-[0.75rem] text-fg-2">
          <span className="sr-only">{t.search.sort}</span>
          <select className="input !min-h-8 !w-auto !py-1 text-[0.75rem]" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="relevance">{t.comments.sortRelevance}</option>
            <option value="newest">{t.comments.sortDate}</option>
            <option value="oldest">{t.comments.sortOldest}</option>
          </select>
        </label>
      </div>
      <div className="mt-4">
        {ctx.locked ? (
          <p className="border border-dashed border-line p-3 text-sm text-fg-2">{t.common.locked}</p>
        ) : ctx.loggedIn ? (
          <CommentForm postId={ctx.postId} isDebate={ctx.isDebate} identities={ctx.identities} />
        ) : (
          <p className="border border-dashed border-line p-3 text-sm text-fg-2">
            <Link href="/login" className="underline">
              {t.comments.loginToComment}
            </Link>
          </p>
        )}
      </div>
      {roots.length === 0 ? (
        <p className="py-8 font-serif text-fg-2">{t.common.empty}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {roots.map((c) => (
            <CommentNode key={c.id} c={c} childrenOf={childrenOf} ctx={ctx} depth={0} />
          ))}
        </ul>
      )}
    </section>
  );
}

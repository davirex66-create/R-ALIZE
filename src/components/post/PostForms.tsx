"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Flag, HelpCircle, Plus } from "lucide-react";
import { addClaimAction, addSourceAction, reportAction } from "@/app/actions/social";
import { addCorrectionAction, investigationAction } from "@/app/actions/posts";
import { REPORT_REASONS, SOURCE_TYPES } from "@/lib/db/types";
import type { ActionState } from "@/lib/actions";
import { Field, FormMessage, SubmitButton } from "../forms/Form";
import { useI18n } from "../I18nProvider";

/** Panel plegable accesible basado en <details>. Se cierra tras un envío correcto. */
function Collapsible({ label, icon, children, open, onToggle, id }: { label: string; icon?: React.ReactNode; children: React.ReactNode; open: boolean; onToggle: (v: boolean) => void; id?: string }) {
  return (
    <details id={id} open={open} onToggle={(e) => onToggle((e.target as HTMLDetailsElement).open)} className="group">
      <summary className="btn btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        {icon} {label}
      </summary>
      <div className="mt-3 border border-line bg-bg-2 p-4">{children}</div>
    </details>
  );
}

function useCloseOnSuccess(state: ActionState, setOpen: (v: boolean) => void, form: React.RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    if (state?.ok) {
      form.current?.reset();
      const id = setTimeout(() => setOpen(false), 1200);
      return () => clearTimeout(id);
    }
  }, [state, setOpen, form]);
}

function LoginLink({ label }: { label: string }) {
  return (
    <Link href="/login" className="btn btn-sm">
      {label}
    </Link>
  );
}

export function AddSourceForm({ postId, loggedIn }: { postId: string; loggedIn: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(addSourceAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useCloseOnSuccess(state, setOpen, ref);
  if (!loggedIn) return <LoginLink label={`+ ${t.post.addSource}`} />;
  return (
    <Collapsible label={t.post.addSource} icon={<Plus size={14} />} open={open} onToggle={setOpen}>
      <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="postId" value={postId} />
        <div className="sm:col-span-2">
          <Field label={t.sourceForm.titleField} name="title" state={state}>
            <input id="title" name="title" className="input" required maxLength={300} />
          </Field>
        </div>
        <Field label={`${t.sourceForm.url} (${t.common.optional})`} name="url" state={state}>
          <input id="url" name="url" type="url" className="input" placeholder="https://" />
        </Field>
        <Field label={t.sourceForm.type} name="type" state={state}>
          <select id="type" name="type" className="input" defaultValue="primary">
            {SOURCE_TYPES.map((s) => (
              <option key={s} value={s}>
                {t.sourceType[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t.sourceForm.author} name="author" state={state}>
          <input id="author" name="author" className="input" maxLength={200} />
        </Field>
        <Field label={t.sourceForm.date} name="date" state={state}>
          <input id="date" name="date" className="input" placeholder="2024 · 2024-05-01" maxLength={40} />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t.sourceForm.claim} name="claim" state={state}>
            <input id="claim" name="claim" className="input" required maxLength={500} />
          </Field>
        </div>
        <Field label={t.sourceForm.stance} name="stance" state={state}>
          <select id="stance" name="stance" className="input" defaultValue="supports">
            <option value="supports">{t.sourceStance.supports}</option>
            <option value="challenges">{t.sourceStance.challenges}</option>
            <option value="context">{t.sourceStance.context}</option>
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field label={t.sourceForm.relevance} name="relevance" state={state}>
            <textarea id="relevance" name="relevance" className="input !min-h-20" required maxLength={1000} />
          </Field>
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <SubmitButton>{t.sourceForm.submit}</SubmitButton>
          <FormMessage state={state?.ok ? { ok: true, message: "✓" } : state} />
        </div>
      </form>
    </Collapsible>
  );
}

export function ClaimForm({ postId, loggedIn }: { postId: string; loggedIn: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState("");
  const [state, action] = useActionState(addClaimAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useCloseOnSuccess(state, setOpen, ref);
  // Rellena el fragmento con el texto seleccionado dentro del cuerpo del artículo.
  useEffect(() => {
    const onSel = () => {
      const sel = window.getSelection();
      const body = document.getElementById("article-body");
      if (!sel || sel.isCollapsed || !body || !sel.anchorNode || !body.contains(sel.anchorNode)) return;
      const text = sel.toString().trim();
      if (text.length >= 8 && text.length <= 500) setQuote(text);
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, []);
  if (!loggedIn) return <LoginLink label={t.post.questionClaim} />;
  return (
    <Collapsible label={t.post.questionClaim} icon={<HelpCircle size={14} />} open={open} onToggle={setOpen}>
      <form ref={ref} action={action} className="space-y-3">
        <input type="hidden" name="postId" value={postId} />
        <p className="text-[0.75rem] text-fg-3">{t.claimForm.hint}</p>
        <Field label={t.claimForm.quote} name="quote" state={state}>
          <textarea id="quote" name="quote" className="input !min-h-16 italic" value={quote} onChange={(e) => setQuote(e.target.value)} required maxLength={500} />
        </Field>
        <Field label={t.claimForm.question} name="question" state={state}>
          <textarea id="question" name="question" className="input !min-h-16" required maxLength={1000} />
        </Field>
        <div className="flex items-center gap-3">
          <SubmitButton>{t.claimForm.submit}</SubmitButton>
          <FormMessage state={state?.ok ? { ok: true, message: "✓" } : state} />
        </div>
      </form>
    </Collapsible>
  );
}

export function ReportForm({ targetType, targetId, loggedIn, compact = false }: { targetType: "post" | "comment" | "user"; targetId: string; loggedIn: boolean; compact?: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(reportAction, null);
  if (!loggedIn)
    return compact ? null : (
      <Link href="/login" className="btn btn-sm btn-ghost">
        <Flag size={14} /> {t.common.report}
      </Link>
    );
  return (
    <details open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)} className="relative">
      <summary className={`${compact ? "font-mono text-[0.6875rem] text-fg-3 hover:text-fg" : "btn btn-sm btn-ghost"} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {!compact && <Flag size={14} />} {t.common.report}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-[min(22rem,85vw)] border border-line-strong bg-surface p-4">
        {state?.ok ? (
          <p role="status" className="text-sm">
            {state.message}
          </p>
        ) : (
          <form action={action} className="space-y-3">
            <p className="font-display text-sm font-bold uppercase">{t.report.title}</p>
            <input type="hidden" name="targetType" value={targetType} />
            <input type="hidden" name="targetId" value={targetId} />
            <Field label={t.report.reason} name="reason" state={state}>
              <select id={`reason-${targetId}`} name="reason" className="input" required defaultValue="">
                <option value="" disabled>
                  —
                </option>
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {t.report.reasons[r]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t.report.details} name="details" state={state}>
              <textarea id={`details-${targetId}`} name="details" className="input !min-h-16" maxLength={1000} />
            </Field>
            <p className="text-[0.6875rem] text-fg-3">{t.report.note}</p>
            <FormMessage state={state} />
            <SubmitButton className="btn btn-sm btn-primary">{t.report.submit}</SubmitButton>
          </form>
        )}
      </div>
    </details>
  );
}

export function CorrectionForm({ postId }: { postId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(addCorrectionAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useCloseOnSuccess(state, setOpen, ref);
  return (
    <Collapsible label={t.post.addCorrection} icon={<Plus size={14} />} open={open} onToggle={setOpen}>
      <form ref={ref} action={action} className="space-y-3">
        <input type="hidden" name="postId" value={postId} />
        <Field label={t.post.corrections} name="text" state={state}>
          <textarea id="correction-text" name="text" className="input" required maxLength={2000} />
        </Field>
        <SubmitButton>{t.post.addCorrection}</SubmitButton>
        <FormMessage state={state?.ok ? { ok: true, message: "✓" } : state} />
      </form>
    </Collapsible>
  );
}

export function InvestigationForm({ postId }: { postId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [field, setField] = useState("update");
  const [state, action] = useActionState(investigationAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useCloseOnSuccess(state, setOpen, ref);
  const L = t.post.investigation;
  const options: [string, string][] = [
    ["update", L.addUpdate],
    ["timeline", L.addTimeline],
    ["openQuestions", L.addQuestion],
    ["findings", L.addFinding],
    ["contradictions", L.addContradiction],
    ["documents", L.documents],
    ["provisional", L.provisional],
  ];
  return (
    <Collapsible label={L.addUpdate} icon={<Plus size={14} />} open={open} onToggle={setOpen}>
      <form ref={ref} action={action} className="space-y-3">
        <input type="hidden" name="postId" value={postId} />
        <Field label={t.search.type} name="field" state={state}>
          <select id="inv-field" name="field" className="input" value={field} onChange={(e) => setField(e.target.value)}>
            {options.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        {field === "timeline" && (
          <Field label={t.sourceForm.date} name="date" state={state}>
            <input id="inv-date" name="date" type="date" className="input" />
          </Field>
        )}
        {(field === "timeline" || field === "documents") && (
          <Field label={t.sourceForm.url} name="url" state={state}>
            <input id="inv-url" name="url" type="url" className="input" required={field === "documents"} />
          </Field>
        )}
        <Field label={t.composer.body} name="text" state={state}>
          <textarea id="inv-text" name="text" className="input" required maxLength={2000} />
        </Field>
        <SubmitButton>{t.common.send}</SubmitButton>
        <FormMessage state={state?.ok ? { ok: true, message: "✓" } : state} />
      </form>
    </Collapsible>
  );
}

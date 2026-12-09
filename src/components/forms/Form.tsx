"use client";

import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/actions";

export function SubmitButton({ children, className = "btn btn-primary", name, value, pendingLabel }: { children: React.ReactNode; className?: string; name?: string; value?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending} name={name} value={value}>
      {pending ? pendingLabel ?? "…" : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.error)
    return (
      <p role="alert" className="border-l-2 border-accent pl-3 text-sm text-accent">
        {state.error}
      </p>
    );
  if (state.ok && state.message)
    return (
      <p role="status" className="border-l-2 border-ok pl-3 text-sm text-ok">
        {state.message}
      </p>
    );
  return null;
}

export function FieldError({ state, name }: { state: ActionState; name: string }) {
  const msg = state?.fieldErrors?.[name];
  return msg ? (
    <p className="field-error" id={`${name}-error`} role="alert">
      {msg}
    </p>
  ) : null;
}

export function Field({ label, name, state, help, children }: { label: string; name: string; state?: ActionState; help?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="field-label">
        {label}
      </label>
      {children}
      {help && <p className="mt-1 text-[0.75rem] text-fg-3">{help}</p>}
      {state !== undefined && <FieldError state={state} name={name} />}
    </div>
  );
}

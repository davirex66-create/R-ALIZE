"use client";

import { useActionState, useState } from "react";
import { changeRoleAction, communityDecisionAction, editorialAction, moderateAction, resolveAppealAction, updateRulesAction } from "@/app/actions/moderation";
import { Field, FormMessage, SubmitButton } from "@/components/forms/Form";

const LABELS: Record<string, string> = {
  dismiss_report: "Desestimar reporte",
  add_context: "Añadir nota de contexto",
  mark_sensitive: "Marcar como sensible",
  hide_post: "Ocultar publicación",
  restore_post: "Restaurar publicación",
  hide_comment: "Ocultar comentario",
  restore_comment: "Restaurar comentario",
  lock_post: "Cerrar conversación",
  unlock_post: "Reabrir conversación",
  suspend_user: "Suspender usuario",
  unsuspend_user: "Levantar suspensión",
};

const RULES = [
  "Amenazas reales",
  "Acoso dirigido",
  "Información personal privada",
  "Explotación sexual",
  "Contenido ilegal",
  "Incitación a la violencia",
  "Suplantación de identidad",
  "Estafa",
  "Spam",
  "Manipulación coordinada",
  "Malware",
  "Contenido íntimo no consentido",
  "Distingue hechos, opiniones e hipótesis",
  "Contenido sensible sin advertencia",
];

export function ModerateForm({ targetId, actions, reportId, compact = false }: { targetId: string; actions: string[]; reportId?: string; compact?: boolean }) {
  const [state, formAction] = useActionState(moderateAction, null);
  const [action, setAction] = useState(actions[0]);
  const needsText = action === "add_context" || action === "mark_sensitive";
  return (
    <form action={formAction} className={`grid gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
      <input type="hidden" name="targetId" value={targetId} />
      {reportId && <input type="hidden" name="reportId" value={reportId} />}
      <Field label="Acción" name="action" state={state}>
        <select id={`act-${targetId}-${reportId ?? ""}`} name="action" className="input" value={action} onChange={(e) => setAction(e.target.value)}>
          {actions.map((a) => (
            <option key={a} value={a}>
              {LABELS[a] ?? a}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Norma aplicada" name="rule" state={state}>
        <select id={`rule-${targetId}-${reportId ?? ""}`} name="rule" className="input" defaultValue="">
          <option value="">—</option>
          {RULES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </Field>
      {action === "suspend_user" && (
        <Field label="Días" name="days" state={state}>
          <input id={`days-${targetId}`} name="days" type="number" min={1} max={365} defaultValue={7} className="input" />
        </Field>
      )}
      {needsText && (
        <div className={compact ? "" : "sm:col-span-2"}>
          <Field label={action === "add_context" ? "Texto de la nota de contexto (visible en la publicación)" : "Motivo de la advertencia (visible)"} name="contextText" state={state}>
            <textarea id={`ctx-${targetId}`} name="contextText" className="input !min-h-16" maxLength={1000} required />
          </Field>
        </div>
      )}
      <div className={compact ? "" : "sm:col-span-2"}>
        <Field label="Motivo público de la decisión (obligatorio)" name="reason" state={state}>
          <textarea id={`reason-${targetId}-${reportId ?? ""}`} name="reason" className="input !min-h-16" required minLength={10} maxLength={1000} />
        </Field>
      </div>
      <div className={`flex items-center gap-3 ${compact ? "" : "sm:col-span-2"}`}>
        <SubmitButton className="btn btn-primary btn-sm">Registrar decisión</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function AppealDecisionForm({ appealId }: { appealId: string }) {
  const [state, action] = useActionState(resolveAppealAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="appealId" value={appealId} />
      <Field label="Respuesta (pública para el usuario)" name="response" state={state}>
        <textarea id={`resp-${appealId}`} name="response" className="input !min-h-16" required minLength={10} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton className="btn btn-sm" name="decision" value="upheld">
          Mantener decisión
        </SubmitButton>
        <SubmitButton className="btn btn-sm btn-primary" name="decision" value="reversed">
          Revertir decisión
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function RoleForm({ userId, role }: { userId: string; role: string }) {
  const [state, action] = useActionState(changeRoleAction, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <select name="role" defaultValue={role} className="input !min-h-8 !w-auto !py-1 text-xs" aria-label="Rol">
        {["user", "editor", "moderator", "admin"].map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <input name="reason" className="input !min-h-8 !w-40 !py-1 text-xs" placeholder="Motivo" aria-label="Motivo" />
      <SubmitButton className="btn btn-sm">OK</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function CommunityDecisionForm({ communityId }: { communityId: string }) {
  const [state, action] = useActionState(communityDecisionAction, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="mt-2 flex flex-wrap items-start gap-2">
      <input type="hidden" name="communityId" value={communityId} />
      <input name="reason" className="input !min-h-8 max-w-xs !py-1 text-sm" placeholder="Motivo público" required minLength={10} aria-label="Motivo" />
      <SubmitButton className="btn btn-sm btn-primary" name="decision" value="approve">
        Aprobar
      </SubmitButton>
      <SubmitButton className="btn btn-sm" name="decision" value="reject">
        Rechazar
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function RulesForm({ communityId, rules }: { communityId: string; rules: string[] }) {
  const [state, action] = useActionState(updateRulesAction, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="communityId" value={communityId} />
      <textarea name="rules" defaultValue={rules.join("\n")} className="input !min-h-32 text-sm" aria-label="Normas (una por línea)" />
      <div className="flex items-center gap-3">
        <SubmitButton className="btn btn-sm">Guardar normas</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function BigPictureForm({ posts, current }: { posts: { id: string; title: string }[]; current?: string }) {
  const [state, action] = useActionState(editorialAction, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="op" value="bigpicture" />
      <select name="postId" defaultValue={current} className="input" aria-label="THE BIG PICTURE">
        {posts.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-3">
        <SubmitButton className="btn btn-sm btn-primary">Destacar</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function DailyQuestionForm({ es, en }: { es: string; en: string }) {
  const [state, action] = useActionState(editorialAction, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="op" value="daily" />
      <input name="es" defaultValue={es} className="input" aria-label="Pregunta (ES)" required />
      <input name="en" defaultValue={en} className="input" aria-label="Question (EN)" />
      <div className="flex items-center gap-3">
        <SubmitButton className="btn btn-sm">Guardar</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function AnnouncementForm({ active }: { active?: string }) {
  const [state, action] = useActionState(editorialAction, null);
  return (
    <form action={action} className="space-y-2">
      <input name="text" defaultValue={active} className="input" aria-label="Aviso general" />
      <div className="flex flex-wrap items-center gap-2">
        <SubmitButton className="btn btn-sm" name="op" value="announce">
          Publicar aviso
        </SubmitButton>
        <SubmitButton className="btn btn-sm" name="op" value="clearAnnounce">
          Retirar aviso
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

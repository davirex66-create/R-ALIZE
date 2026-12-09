"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toggleReactionAction } from "@/app/actions/social";
import type { ReactionType } from "@/lib/db/types";
import { useI18n } from "../I18nProvider";

const ORDER: ReactionType[] = ["well_argued", "informative", "adds_context", "made_me_think", "needs_sources", "questionable"];
const GLYPH: Record<ReactionType, string> = {
  well_argued: "§",
  informative: "i",
  adds_context: "+",
  made_me_think: "?!",
  needs_sources: "[ ]",
  questionable: "≠",
};

export function ReactionBar({
  targetType,
  targetId,
  counts,
  mine,
  loggedIn,
  compact = false,
  own = false,
}: {
  targetType: "post" | "comment";
  targetId: string;
  counts: Partial<Record<ReactionType, number>>;
  mine: ReactionType[];
  loggedIn: boolean;
  compact?: boolean;
  own?: boolean;
}) {
  const { t } = useI18n();
  const [state, setState] = useState({ counts, mine });
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const types = compact ? ORDER.filter((r) => (state.counts[r] ?? 0) > 0 || state.mine.includes(r)) : ORDER;

  const toggle = (type: ReactionType) => {
    const active = state.mine.includes(type);
    const prev = state;
    setState({
      counts: { ...state.counts, [type]: Math.max(0, (state.counts[type] ?? 0) + (active ? -1 : 1)) },
      mine: active ? state.mine.filter((x) => x !== type) : [...state.mine, type],
    });
    setError(null);
    start(async () => {
      const fd = new FormData();
      fd.set("type", type);
      fd.set("targetType", targetType);
      fd.set("targetId", targetId);
      const res = await toggleReactionAction(fd);
      if (!res.ok) {
        setState(prev);
        setError(res.error ?? t.common.error);
      }
    });
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-1.5" aria-label={t.reaction.note}>
        {types.map((r) => {
          const n = state.counts[r] ?? 0;
          const active = state.mine.includes(r);
          const cls = `inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[0.6875rem] transition-colors ${
            active ? "border-fg bg-fg text-bg" : "border-line text-fg-2 hover:border-fg-2 hover:text-fg"
          } ${r === "needs_sources" || r === "questionable" ? "border-dashed" : ""}`;
          const content = (
            <>
              <span aria-hidden="true" className={active ? "" : "text-fg-3"}>
                {GLYPH[r]}
              </span>
              {t.reaction[r]}
              {n > 0 && <span className={active ? "" : "text-fg"}>{n}</span>}
            </>
          );
          return (
            <li key={r}>
              {loggedIn && !own ? (
                <button type="button" onClick={() => toggle(r)} aria-pressed={active} className={cls}>
                  {content}
                </button>
              ) : loggedIn ? (
                <span className={cls}>{content}</span>
              ) : (
                <Link href="/login" className={cls}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-1 text-[0.75rem] text-accent">
          {error}
        </p>
      )}
    </div>
  );
}

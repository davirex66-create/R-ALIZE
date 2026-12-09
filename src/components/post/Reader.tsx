"use client";

import { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { recordReadAction } from "@/app/actions/social";
import { useI18n } from "../I18nProvider";

export function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = document.getElementById("article-body");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setP(Math.min(1, Math.max(0, -r.top / Math.max(1, total))));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <div className="reading-progress" style={{ transform: `scaleX(${p})`, width: "100%" }} role="progressbar" aria-label="Progreso de lectura" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} />;
}

export function FocusToggle() {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.focus = String(on);
    return () => {
      document.documentElement.dataset.focus = "false";
    };
  }, [on]);
  return (
    <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOn(!on)} aria-pressed={on}>
      {on ? <Minimize2 size={14} /> : <Maximize2 size={14} />} {on ? t.post.exitFocus : t.post.focus}
    </button>
  );
}

/** Registra una lectura (señal de afinidad) tras 15 s en la página. */
export function ReadTracker({ postId }: { postId: string }) {
  useEffect(() => {
    const id = setTimeout(() => void recordReadAction(postId), 15_000);
    return () => clearTimeout(id);
  }, [postId]);
  return null;
}

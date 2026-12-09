"use client";

import { useState } from "react";
import { PanelRight, X } from "lucide-react";
import { useI18n } from "../I18nProvider";

/** Botón de panel contextual para tablet (md–xl), donde no cabe la tercera columna. */
export function ContextToggle() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    document.getElementById("context-panel")?.setAttribute("data-open", String(next));
  };
  return (
    <button type="button" onClick={toggle} className="btn fixed bottom-5 right-5 z-[70] hidden bg-bg md:inline-flex xl:hidden" aria-expanded={open} aria-controls="context-panel">
      {open ? <X size={16} /> : <PanelRight size={16} />} {t.nav.context}
    </button>
  );
}

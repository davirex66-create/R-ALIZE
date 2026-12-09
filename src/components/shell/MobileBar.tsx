"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, Compass, Home, Menu, PanelRight, Plus, X } from "lucide-react";
import { useI18n } from "../I18nProvider";

/**
 * Navegación móvil: barra inferior + paneles desplegables. Reutiliza los
 * mismos nodos de navegación y contexto que el escritorio (sin duplicarlos)
 * alternando el atributo data-open.
 */
export function MobileBar({ loggedIn, unread }: { loggedIn: boolean; unread: number }) {
  const { t } = useI18n();
  const path = usePathname();
  const [panel, setPanel] = useState<null | "nav" | "context">(null);

  useEffect(() => setPanel(null), [path]);
  useEffect(() => {
    const nav = document.getElementById("left-nav");
    const ctx = document.getElementById("context-panel");
    nav?.setAttribute("data-open", String(panel === "nav"));
    ctx?.setAttribute("data-open", String(panel === "context"));
    document.body.style.overflow = panel ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel]);

  const item = "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 font-mono text-[0.5625rem] uppercase tracking-wider";
  return (
    <>
      {panel && (
        <button
          type="button"
          onClick={() => setPanel(null)}
          className="fixed right-3 top-3 z-[70] btn bg-bg"
          aria-label={t.common.close}
        >
          <X size={18} />
        </button>
      )}
      <nav aria-label={t.nav.menu} className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-bg md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <Link href="/" className={`${item} ${path === "/" ? "text-fg" : "text-fg-2"}`}>
          <Home size={19} aria-hidden="true" />
          {t.nav.home}
        </Link>
        <Link href="/explore" className={`${item} ${path.startsWith("/explore") ? "text-fg" : "text-fg-2"}`}>
          <Compass size={19} aria-hidden="true" />
          {t.nav.explore}
        </Link>
        <Link href={loggedIn ? "/publish" : "/login?next=/publish"} className={`${item} text-accent`} aria-label={t.nav.publish}>
          <span className="flex h-8 w-8 items-center justify-center bg-accent text-white">
            <Plus size={20} aria-hidden="true" />
          </span>
        </Link>
        <Link href={loggedIn ? "/notifications" : "/login"} className={`${item} relative ${path.startsWith("/notifications") ? "text-fg" : "text-fg-2"}`}>
          <Bell size={19} aria-hidden="true" />
          {unread > 0 && <span className="absolute right-[30%] top-1.5 h-2 w-2 bg-accent" aria-label={`${unread}`} />}
          {t.nav.notifications.slice(0, 8)}
        </Link>
        <button type="button" onClick={() => setPanel(panel === "context" ? null : "context")} className={`${item} text-fg-2`} aria-expanded={panel === "context"} aria-controls="context-panel">
          <PanelRight size={19} aria-hidden="true" />
          {t.nav.context}
        </button>
        <button type="button" onClick={() => setPanel(panel === "nav" ? null : "nav")} className={`${item} text-fg-2`} aria-expanded={panel === "nav"} aria-controls="left-nav">
          <Menu size={19} aria-hidden="true" />
          {t.nav.menu}
        </button>
      </nav>
    </>
  );
}

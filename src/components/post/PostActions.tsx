"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Bookmark, BookmarkCheck, Share2 } from "lucide-react";
import { toggleBookmarkAction } from "@/app/actions/social";
import { useI18n } from "../I18nProvider";

export function BookmarkButton({ targetId, targetType = "post", saved, loggedIn, label = true }: { targetId: string; targetType?: "post" | "comment"; saved: boolean; loggedIn: boolean; label?: boolean }) {
  const { t } = useI18n();
  const [on, setOn] = useState(saved);
  const [, start] = useTransition();
  if (!loggedIn)
    return (
      <Link href="/login" className="btn btn-sm btn-ghost" aria-label={t.common.save}>
        <Bookmark size={14} /> {label && t.common.save}
      </Link>
    );
  return (
    <button
      type="button"
      className="btn btn-sm btn-ghost"
      aria-pressed={on}
      aria-label={on ? t.common.saved : t.common.save}
      onClick={() => {
        setOn(!on);
        start(async () => {
          const fd = new FormData();
          fd.set("targetId", targetId);
          fd.set("targetType", targetType);
          const r = await toggleBookmarkAction(fd);
          if (!r.ok) setOn(on);
        });
      }}
    >
      {on ? <BookmarkCheck size={14} className="text-accent" /> : <Bookmark size={14} />} {label && (on ? t.common.saved : t.common.save)}
    </button>
  );
}

export function ShareButton({ path, title }: { path: string; title: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm btn-ghost"
      onClick={async () => {
        const url = new URL(path, window.location.origin).toString();
        try {
          if (navigator.share) await navigator.share({ title, url });
          else {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }
        } catch {
          /* cancelado por el usuario */
        }
      }}
    >
      <Share2 size={14} /> {copied ? t.common.copied : t.common.share}
    </button>
  );
}

export function SensitiveGate({ reason, children, bypass }: { reason: string; children: React.ReactNode; bypass: boolean }) {
  const { t } = useI18n();
  const [show, setShow] = useState(bypass);
  if (show) return <>{children}</>;
  return (
    <div className="border border-dashed border-line-strong p-4">
      <p className="kicker kicker-accent">{t.common.sensitive}</p>
      <p className="mt-1 text-sm text-fg-2">{reason}</p>
      <button type="button" className="btn btn-sm mt-3" onClick={() => setShow(true)}>
        {t.common.showContent}
      </button>
    </div>
  );
}

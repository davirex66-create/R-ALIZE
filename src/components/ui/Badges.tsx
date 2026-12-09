import type { Dict } from "@/lib/i18n/es";
import type { Nature, PostKind } from "@/lib/db/types";
import type { SourceStatus } from "@/lib/domain/view";

export function NatureBadge({ nature, t }: { nature: Nature; t: Dict }) {
  const strong = nature === "opinion" || nature === "satire" || nature === "hypothesis" || nature === "testimony";
  return (
    <span className={`tag ${strong ? "tag-accent" : ""}`} title={t.natureHelp[nature]}>
      {t.nature[nature].toUpperCase()}
    </span>
  );
}

export function KindLabel({ kind, t }: { kind: PostKind; t: Dict }) {
  return <span className="kicker">{t.kind[kind]}</span>;
}

const STATUS_DOT: Record<SourceStatus, string> = {
  sourced: "bg-ok",
  partial: "bg-warn",
  contested: "bg-warn",
  none: "bg-accent",
  notRequired: "bg-deco",
};

export function SourceStatusBadge({ status, count, t }: { status: SourceStatus; count: number; t: Dict }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[0.6875rem] text-fg-2" title={t.sourceStatus[status]}>
      <span className={`inline-block h-1.5 w-1.5 ${STATUS_DOT[status]}`} aria-hidden="true" />
      {t.sourceStatus[status]}
      {count > 0 && <span className="text-fg-3">· {count}</span>}
    </span>
  );
}

export function DemoBadge({ t }: { t: Dict }) {
  return (
    <span className="demo-badge" title={t.common.demoNotice}>
      {t.common.demo}
    </span>
  );
}

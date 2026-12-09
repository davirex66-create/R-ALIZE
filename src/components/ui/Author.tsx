import Link from "next/link";
import type { PublicAuthor } from "@/lib/domain/view";
import type { Dict } from "@/lib/i18n/es";
import { credibilityLevel } from "@/lib/domain/credibility-level";

export function Avatar({ author, size = 28 }: { author: PublicAuthor; size?: number }) {
  const initial = author.mode === "anonymous" ? "#" : author.name.slice(0, 1).toUpperCase();
  if (author.avatarUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={author.avatarUrl} alt="" width={size} height={size} className="shrink-0 object-cover grayscale" style={{ width: size, height: size }} loading="lazy" />;
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center font-display font-bold ${author.mode === "anonymous" ? "bg-bg-2 text-fg-2 border border-line" : "bg-fg text-bg"}`}
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {initial}
    </span>
  );
}

export function AuthorName({ author, t, showCred = false }: { author: PublicAuthor; t: Dict; showCred?: boolean }) {
  if (author.mode === "anonymous")
    return (
      <span className="font-mono text-[0.8125rem] text-fg" title={t.identity.anonHelp}>
        {t.common.anonymous} <span className="text-fg-2">#{author.tag}</span>
        {author.isOp && <span className="ml-1 tag tag-solid !py-0 !text-[0.625rem]">{t.common.op}</span>}
      </span>
    );
  if (author.mode === "deleted") return <span className="text-fg-3 text-sm">[—]</span>;
  const roleLabel = author.role ? t.profile.role[author.role] : "";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      <Link href={author.href!} className="font-semibold text-[0.8125rem] hover:underline">
        {author.name}
      </Link>
      <span className="font-mono text-[0.6875rem] text-fg-3">
        {author.mode === "pseudonym" ? `~${author.handle}` : `@${author.handle}`}
      </span>
      {author.mode === "pseudonym" && <span className="tag !py-0 !text-[0.625rem]">{t.common.pseudonym}</span>}
      {roleLabel && <span className="tag !py-0 !text-[0.625rem]">{roleLabel}</span>}
      {showCred && author.credibility !== undefined && (
        <span className="font-mono text-[0.625rem] text-fg-3" title={t.credibility.intro}>
          CRED {credibilityLevel(author.credibility)}/4
        </span>
      )}
    </span>
  );
}

import Link from "next/link";
import { getDict } from "@/lib/i18n";

export default async function NotFound() {
  const t = await getDict();
  return (
    <div className="mx-auto max-w-[780px] px-6 py-24">
      <p className="font-mono text-sm text-accent">404</p>
      <h1 className="mt-3 font-display text-5xl font-bold uppercase tracking-tight">{t.common.notFound}</h1>
      <p className="mt-4 max-w-lg font-serif text-lg text-fg-2">{t.common.notFoundText}</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="btn btn-primary">
          {t.common.backHome}
        </Link>
        <Link href="/search" className="btn">
          {t.nav.search}
        </Link>
      </div>
    </div>
  );
}

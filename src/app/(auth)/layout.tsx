import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { getDict } from "@/lib/i18n";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getDict();
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between border-r border-line bg-bg-2 p-10 md:flex">
        <Link href="/">
          <Logo size="lg" />
        </Link>
        <div>
          <p className="font-display text-5xl font-bold leading-[0.95] tracking-tight">
            Don&apos;t believe.
            <br />
            <span className="text-accent">Investigate.</span>
          </p>
          <p className="mt-6 max-w-sm font-serif text-lg text-fg-2">{t.auth.readWithout}</p>
        </div>
        <p className="font-mono text-[0.6875rem] uppercase tracking-[0.25em] text-fg-3">{t.brand.slogan2}</p>
      </div>
      <main id="main" className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-10 block md:hidden">
            <Logo />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}

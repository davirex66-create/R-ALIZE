import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getDict } from "@/lib/i18n";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Login", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/" } = await searchParams;
  if (await getCurrentUser()) redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
  const t = await getDict();
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight">{t.auth.loginTitle}</h1>
      <p className="mb-8 mt-2 text-sm text-fg-2">{t.auth.readWithout}</p>
      <LoginForm next={next} />
      <p className="mt-8 border-t border-line pt-4 font-mono text-[0.6875rem] leading-relaxed text-fg-3">{t.auth.demoHint}</p>
    </>
  );
}

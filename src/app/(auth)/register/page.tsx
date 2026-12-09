import type { Metadata } from "next";
import { getDict } from "@/lib/i18n";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Sign up", robots: { index: false } };

export default async function RegisterPage() {
  const t = await getDict();
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight">{t.auth.registerTitle}</h1>
      <p className="mb-8 mt-2 text-sm text-fg-2">Wake up. Think for yourself.</p>
      <RegisterForm />
    </>
  );
}

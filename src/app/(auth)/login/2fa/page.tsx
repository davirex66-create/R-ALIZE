import { redirect } from "next/navigation";
import { getPending2faUser } from "@/lib/auth/session";
import { TwoFactorForm } from "./TwoFactorForm";

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!(await getPending2faUser())) redirect("/login");
  const { next = "/" } = await searchParams;
  return <TwoFactorForm next={next} />;
}

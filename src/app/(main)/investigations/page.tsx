import { KindList, listParams, type ListSP } from "@/components/post/KindList";
import { getDict } from "@/lib/i18n";

export const metadata = { title: "Investigaciones" };
export default async function Page({ searchParams }: { searchParams: ListSP }) {
  const t = await getDict();
  return <KindList kind="investigation" kicker="/investigations/" title={t.nav.investigations} intro={t.kindHelp.investigation + " Don't believe. Investigate."} base="/investigations" {...await listParams(searchParams)} publishKind="investigation" />;
}

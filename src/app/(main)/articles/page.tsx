import { KindList, listParams, type ListSP } from "@/components/post/KindList";
import { getDict } from "@/lib/i18n";

export const metadata = { title: "Artículos" };
export default async function Page({ searchParams }: { searchParams: ListSP }) {
  const t = await getDict();
  return <KindList kind="article" kicker="RƎALIZE." title={t.nav.articles} intro="Think beyond the headlines." base="/articles" {...await listParams(searchParams)} publishKind="article" />;
}

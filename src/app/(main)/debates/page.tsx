import { KindList, listParams, type ListSP } from "@/components/post/KindList";
import { getDict } from "@/lib/i18n";

export const metadata = { title: "Debates" };
export default async function Page({ searchParams }: { searchParams: ListSP }) {
  const t = await getDict();
  return <KindList kind={["debate", "question"]} kicker={t.post.argumentMap} title={t.nav.debates} intro="Challenge your own beliefs." base="/debates" {...await listParams(searchParams)} publishKind="debate" />;
}

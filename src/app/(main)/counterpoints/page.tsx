import { KindList, listParams, type ListSP } from "@/components/post/KindList";
import { getDict } from "@/lib/i18n";

export const metadata = { title: "Contrapuntos" };
export default async function Page({ searchParams }: { searchParams: ListSP }) {
  const t = await getDict();
  return <KindList kind="counterpoint" kicker={t.post.theOtherSide} title={t.nav.counterpoints} intro={t.post.otherSideIntro} base="/counterpoints" {...await listParams(searchParams)} />;
}

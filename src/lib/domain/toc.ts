import { slugify } from "../util";

/** Añade ids a h2/h3 del HTML saneado y devuelve el índice de contenidos. */
export function withHeadingIds(html: string): { html: string; toc: { id: string; text: string; level: 2 | 3 }[] } {
  const toc: { id: string; text: string; level: 2 | 3 }[] = [];
  const used = new Set<string>();
  const out = html.replace(/<(h2|h3)>([\s\S]*?)<\/\1>/gi, (_, tag: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
    let id = slugify(text) || "seccion";
    while (used.has(id)) id += "-1";
    used.add(id);
    toc.push({ id, text, level: tag.toLowerCase() === "h2" ? 2 : 3 });
    return `<${tag} id="${id}">${inner}</${tag}>`;
  });
  return { html: out, toc };
}

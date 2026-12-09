import sanitizeHtml from "sanitize-html";

/**
 * Saneado del contenido enriquecido (protección XSS).
 * Lista blanca estricta de etiquetas y atributos. Todo HTML que llega del
 * editor pasa por aquí en el servidor antes de persistirse.
 */
const YT = /^https:\/\/(www\.)?(youtube-nocookie\.com|youtube\.com)\/embed\/[A-Za-z0-9_-]{6,20}(\?[\w=&-]*)?$/;

export function sanitizeRichHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: [
      "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
      "blockquote", "code", "pre", "hr", "img", "figure", "figcaption", "table", "thead", "tbody",
      "tr", "th", "td", "sup", "sub", "iframe", "div",
    ],
    allowedAttributes: {
      a: ["href", "title", "rel", "target"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      iframe: ["src", "title", "allowfullscreen", "loading", "referrerpolicy"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
      div: ["data-youtube-video"],
      code: ["class"],
    },
    allowedSchemes: ["https", "http", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
    allowProtocolRelative: false,
    allowedClasses: { code: [/^language-[a-z0-9]+$/] },
    exclusiveFilter: (frame) => frame.tag === "iframe" && !YT.test(frame.attribs.src ?? ""),
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: "nofollow ugc noopener noreferrer", target: "_blank" },
      }),
      img: (tagName, attribs) => {
        const src = attribs.src ?? "";
        // Solo imágenes propias (/media/…) o https externas.
        const ok = src.startsWith("/media/") || src.startsWith("https://");
        return { tagName: ok ? tagName : "span", attribs: ok ? { ...attribs, loading: "lazy" } : {} };
      },
      iframe: (tagName, attribs) => ({
        tagName,
        attribs: {
          src: (attribs.src ?? "").replace("https://www.youtube.com/", "https://www.youtube-nocookie.com/").replace("https://youtube.com/", "https://www.youtube-nocookie.com/"),
          title: attribs.title ?? "Vídeo",
          allowfullscreen: "true",
          loading: "lazy",
          referrerpolicy: "strict-origin-when-cross-origin",
        },
      }),
    },
  });
}

/**
 * Texto plano (comentarios, mensajes, títulos): se eliminan caracteres de
 * control y etiquetas. No se codifican entidades porque React escapa todo el
 * texto al renderizar; nunca se inserta como HTML.
 */
export function cleanText(input: string, max = 20_000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .trim()
    .slice(0, max);
}

export function safeUrl(input?: string | null): string | undefined {
  if (!input) return undefined;
  try {
    const u = new URL(input.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

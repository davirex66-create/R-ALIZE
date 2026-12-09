/**
 * CRITICAL MODE — analizador heurístico.
 *
 * No usa IA ni modelos estadísticos: aplica reglas lingüísticas sencillas
 * (español e inglés) para señalar patrones que merece la pena examinar.
 * Sus resultados son pistas, NO veredictos: puede producir falsos positivos y
 * falsos negativos, y nunca determina si una afirmación es verdadera.
 */

export type SentenceFlag = "claim" | "uncited" | "opinion" | "absolute" | "loaded" | "hedge" | "authority" | "dilemma" | "question";

export interface AnalyzedSentence {
  text: string;
  flags: SentenceFlag[];
}
export interface AnalyzedBlock {
  type: "p" | "h" | "li" | "quote";
  sentences: AnalyzedSentence[];
}
export interface CriticalAnalysis {
  blocks: AnalyzedBlock[];
  counts: Record<SentenceFlag, number>;
  totalSentences: number;
  investigate: { type: "evidence" | "exceptions" | "authority" | "dilemma"; text: string }[];
}

const RX = {
  opinion: /\b(creo|creemos|pienso|considero|opino|en mi opini[oó]n|me parece|deber[ií]a(?:n|mos)?|propongo|discrepo|estoy de acuerdo|i think|i believe|in my opinion|we should|should|ought to|i propose)\b/i,
  hedge: /\b(quiz[aá]s?|tal vez|posiblemente|probablemente|puede que|parece|sugiere|podr[ií]a(?:n)?|plausible|maybe|perhaps|possibly|probably|might|could|suggests?|seems?)\b/i,
  absolute: /\b(siempre|nunca|todos|todas|nadie|nada|ninguno|ninguna|jam[aá]s|totalmente|absolutamente|completamente|always|never|everyone|everybody|nobody|none|completely|totally)\b/i,
  loaded: /\b(esc[aá]ndalo|vergonzos[oa]|brutal|indignante|terrible|cat[aá]strofe|mentira|traici[oó]n|malvad[oa]|asqueros[oa]|outrageous|shameful|disaster|lies?|betrayal|evil|disgusting)\b/i,
  authority: /\b(los expertos|los cient[ií]ficos|(?:los )?estudios (?:demuestran|muestran)|est[aá] demostrado|todo el mundo sabe|se sabe que|experts say|scientists say|studies show|it is proven|everyone knows)\b/i,
  dilemma: /\b(solo hay dos|o est[aá]s con|either\b.+\bor\b|only two options|o bien\b.+\bo bien)\b/i,
  attribution: /\b(seg[uú]n|dicen?|dijo|aseguran?|afirman?|afirm[oó]|demuestra|muestra|establece|public[oó]|publicaron|advirti[oó]|propusieron|escribi[oó]|recoge|according to|says?|said|claims?|shows?|found|published|states?|wrote|warned)\b/i,
  copula: /\b(es|son|fue|fueron|ha sido|han sido|existe|existen|est[aá]n?|is|are|was|were|has been|have been|exists?)\b/i,
  digit: /\d/,
  reference: /\(\d{4}\)|\b(?:en|in) \d{4}\b|\[\d+\]/,
};

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÚÑ¿¡«"“(])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
}

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export function analyzeSentence(s: string, anchorTexts: string[] = []): SentenceFlag[] {
  const flags: SentenceFlag[] = [];
  const isQuestion = /[?¿]/.test(s);
  if (isQuestion) flags.push("question");
  const opinion = RX.opinion.test(s);
  if (opinion) flags.push("opinion");
  if (RX.hedge.test(s)) flags.push("hedge");
  if (RX.absolute.test(s)) flags.push("absolute");
  if (RX.loaded.test(s)) flags.push("loaded");
  if (RX.authority.test(s)) flags.push("authority");
  if (RX.dilemma.test(s)) flags.push("dilemma");
  const hasDigit = RX.digit.test(s);
  const attribution = RX.attribution.test(s);
  const isClaim = !isQuestion && !opinion && (hasDigit || attribution || flags.includes("authority") || RX.copula.test(s));
  if (isClaim) {
    flags.push("claim");
    const cited = RX.reference.test(s) || anchorTexts.some((a) => a.length > 2 && s.includes(a));
    if (!cited && (hasDigit || attribution || flags.includes("absolute") || flags.includes("authority"))) flags.push("uncited");
  }
  return flags;
}

export function analyzeHtml(html: string): CriticalAnalysis {
  const blocks: AnalyzedBlock[] = [];
  const re = /<(p|h2|h3|h4|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    const inner = m[2];
    if (tag === "blockquote" || tag === "li") {
      // Evita duplicar párrafos anidados: se toma el texto del bloque completo.
    }
    const anchors = [...inner.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)].map((a) => decode(a[1].replace(/<[^>]+>/g, "")).trim());
    const text = decode(inner.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (!text) continue;
    const type: AnalyzedBlock["type"] = tag.startsWith("h") ? "h" : tag === "li" ? "li" : tag === "blockquote" ? "quote" : "p";
    if (type === "h") {
      blocks.push({ type, sentences: [{ text, flags: [] }] });
      continue;
    }
    blocks.push({ type, sentences: splitSentences(text).map((s) => ({ text: s, flags: analyzeSentence(s, anchors) })) });
  }
  // Los <p> dentro de <blockquote> o <li> se capturan dos veces; se deduplican.
  const seen = new Set<string>();
  const unique = blocks.filter((b) => {
    const key = b.sentences.map((s) => s.text).join(" ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const counts = { claim: 0, uncited: 0, opinion: 0, absolute: 0, loaded: 0, hedge: 0, authority: 0, dilemma: 0, question: 0 } as Record<SentenceFlag, number>;
  let total = 0;
  const investigate: CriticalAnalysis["investigate"] = [];
  for (const b of unique) {
    if (b.type === "h") continue;
    for (const s of b.sentences) {
      total++;
      for (const f of s.flags) counts[f]++;
      if (investigate.length < 6) {
        if (s.flags.includes("authority")) investigate.push({ type: "authority", text: s.text });
        else if (s.flags.includes("uncited")) investigate.push({ type: "evidence", text: s.text });
        else if (s.flags.includes("dilemma")) investigate.push({ type: "dilemma", text: s.text });
        else if (s.flags.includes("absolute") && !s.flags.includes("question")) investigate.push({ type: "exceptions", text: s.text });
      }
    }
  }
  return { blocks: unique, counts, totalSentences: total, investigate };
}

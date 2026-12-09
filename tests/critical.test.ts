import { describe, expect, it } from "vitest";
import { analyzeHtml, analyzeSentence } from "@/lib/domain/critical";
import { withHeadingIds } from "@/lib/domain/toc";

describe("Critical Mode (heurístico)", () => {
  it("distingue opinión de afirmación factual", () => {
    expect(analyzeSentence("Creo que deberíamos leer más.")).toContain("opinion");
    expect(analyzeSentence("El reglamento se publicó en 2016.")).toContain("claim");
  });
  it("marca afirmaciones sin referencia y apelaciones a la autoridad", () => {
    const f = analyzeSentence("Los expertos dicen que todos los jóvenes leen menos.");
    expect(f).toContain("authority");
    expect(f).toContain("absolute");
    expect(f).toContain("uncited");
  });
  it("considera citada una afirmación con año entre paréntesis o enlace", () => {
    expect(analyzeSentence("Postman lo advirtió en un libro (1985).")).not.toContain("uncited");
    expect(analyzeSentence("Según el texto oficial, existe ese derecho.", ["texto oficial"])).not.toContain("uncited");
  });
  it("genera preguntas para investigar y recuentos", () => {
    const a = analyzeHtml("<h2>Título</h2><p>Siempre ha sido así. Según dicen, hay 3 casos.</p><p>Me parece mal.</p>");
    expect(a.totalSentences).toBe(3);
    expect(a.counts.opinion).toBe(1);
    expect(a.investigate.length).toBeGreaterThan(0);
  });
});

describe("índice de contenidos", () => {
  it("añade ids únicos a los encabezados", () => {
    const { html, toc } = withHeadingIds("<h2>Uno</h2><p>x</p><h3>Dos</h3><h2>Uno</h2>");
    expect(toc.map((x) => x.id)).toEqual(["uno", "dos", "uno-1"]);
    expect(html).toContain('<h2 id="uno">');
  });
});

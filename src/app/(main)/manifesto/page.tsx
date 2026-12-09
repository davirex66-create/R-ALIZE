import type { Metadata } from "next";
import { Logo } from "@/components/brand/Logo";
import { getLocale } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "The Manifesto",
  description: "No estamos aquí para decirte qué debes pensar. Estamos aquí para recordarte que puedes pensar por ti mismo.",
};

/** Texto oficial del manifiesto (ES). La versión EN es una traducción. */
const ES: (string | { big: string })[] = [
  "Vivimos en una época en la que tenemos acceso a más información que nunca, pero comprender la realidad resulta cada vez más difícil.",
  "Las redes sociales compiten por nuestra atención. Los titulares simplifican problemas complejos. Las opiniones se confunden con los hechos y las emociones sustituyen con demasiada frecuencia al razonamiento.",
  { big: "RƎALIZE. nace como una alternativa." },
  { big: "No estamos aquí para decirte qué debes pensar." },
  { big: "Estamos aquí para recordarte que puedes pensar por ti mismo." },
  "Creemos que ninguna institución, ideología, gobierno, empresa, medio de comunicación o comunidad debería estar exenta de ser cuestionada.",
  { big: "Tampoco nosotros." },
  "Creemos que reconocer un error es una demostración de inteligencia. Que cambiar de opinión ante nuevas evidencias es una virtud. Que escuchar a quienes piensan diferente puede ser más enriquecedor que escuchar únicamente a quienes nos dan la razón.",
  "No confundimos libertad con impunidad.",
  "No confundimos popularidad con verdad.",
  "No confundimos escepticismo con negación.",
  "No confundimos una pregunta con una respuesta.",
  "Queremos dar espacio a las historias ignoradas, a las preguntas incómodas, a las investigaciones independientes y a las personas que se atreven a mirar más allá de los titulares.",
  "No prometemos tener todas las respuestas.",
  { big: "Prometemos construir un espacio donde buscarlas." },
];

const EN: (string | { big: string })[] = [
  "We live in an age in which we have access to more information than ever, yet understanding reality is becoming harder and harder.",
  "Social networks compete for our attention. Headlines simplify complex problems. Opinions are mistaken for facts, and emotions too often replace reasoning.",
  { big: "RƎALIZE. is born as an alternative." },
  { big: "We are not here to tell you what to think." },
  { big: "We are here to remind you that you can think for yourself." },
  "We believe that no institution, ideology, government, company, media outlet or community should be exempt from being questioned.",
  { big: "Not even us." },
  "We believe that admitting a mistake is a sign of intelligence. That changing your mind in the face of new evidence is a virtue. That listening to those who think differently can be more enriching than listening only to those who agree with us.",
  "We do not confuse freedom with impunity.",
  "We do not confuse popularity with truth.",
  "We do not confuse scepticism with denial.",
  "We do not confuse a question with an answer.",
  "We want to give space to ignored stories, uncomfortable questions, independent investigations and the people who dare to look beyond the headlines.",
  "We do not promise to have all the answers.",
  { big: "We promise to build a space in which to look for them." },
];

export default async function ManifestoPage() {
  const locale = await getLocale();
  const text = locale === "en" ? EN : ES;
  return (
    <article className="mx-auto max-w-[860px] px-5 pb-24 pt-12 sm:px-10">
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.3em] text-accent">The Manifesto</p>
      <h1 className="mt-6">
        <Logo size="xl" />
      </h1>
      {locale === "en" && <p className="mt-4 font-mono text-[0.6875rem] text-fg-3">English translation. The original text is in Spanish.</p>}
      <div className="mt-16 space-y-8">
        {text.map((p, i) =>
          typeof p === "string" ? (
            <p key={i} className={`font-serif leading-relaxed text-fg-2 ${p.startsWith("No confundimos") || p.startsWith("We do not confuse") ? "border-l-[3px] border-accent pl-5 text-[1.5rem] text-fg" : "text-[1.375rem]"}`}>
              {p}
            </p>
          ) : (
            <p key={i} className="font-display text-[clamp(1.9rem,4.6vw,3.25rem)] font-bold leading-[1.02] tracking-[-0.025em]">
              {p.big}
            </p>
          ),
        )}
      </div>
      <div className="mt-24 border-t-[3px] border-fg pt-8">
        <p className="font-display text-[clamp(2.5rem,8vw,5.5rem)] font-bold uppercase leading-[0.92] tracking-[-0.04em]">
          Read.
          <br />
          Question.
          <br />
          Investigate.
          <br />
          <span className="text-accent">Understand.</span>
        </p>
        <div className="mt-16">
          <Logo size="lg" />
          <p className="mt-4 font-mono text-sm uppercase tracking-[0.3em]">Question everything. Including yourself.</p>
        </div>
      </div>
    </article>
  );
}

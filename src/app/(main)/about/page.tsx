import Link from "next/link";
import { InfoPage } from "@/components/ui/InfoPage";
import { getLocale } from "@/lib/i18n";

export const metadata = { title: "Acerca de RƎALIZE." };

export default async function AboutPage() {
  const es = (await getLocale()) === "es";
  return (
    <InfoPage
      kicker="The world is not what it seems."
      title={es ? "Acerca de RƎALIZE." : "About RƎALIZE."}
      intro={
        es
          ? "Una plataforma independiente de periodismo ciudadano, información, investigación colectiva, debate social y pensamiento crítico. No te decimos qué pensar: te damos herramientas para pensar por ti mismo."
          : "An independent platform for citizen journalism, information, collective investigation, social debate and critical thinking. We don't tell you what to think: we give you tools to think for yourself."
      }
      sections={[
        {
          title: es ? "Principios" : "Principles",
          list: es
            ? ["Libertad de expresión", "Pensamiento crítico", "Transparencia", "Independencia informativa", "Curiosidad intelectual", "Responsabilidad individual", "Anonimato opcional", "Diversidad de opiniones", "Investigación colectiva", "Contraste de fuentes", "Cuestionamiento de la autoridad", "Rechazo de la censura arbitraria", "Diferenciación entre hechos, opiniones e hipótesis"]
            : ["Freedom of expression", "Critical thinking", "Transparency", "Editorial independence", "Intellectual curiosity", "Individual responsibility", "Optional anonymity", "Diversity of opinion", "Collective investigation", "Source checking", "Questioning authority", "Rejecting arbitrary censorship", "Distinguishing facts, opinions and hypotheses"],
        },
        {
          title: es ? "Qué nos hace diferentes" : "What makes us different",
          list: es
            ? [
                "THE BIG PICTURE: contenido editorial destacado.",
                "THE OTHER SIDE: perspectivas alternativas en cada artículo.",
                "CRITICAL MODE: lectura crítica asistida por reglas transparentes.",
                "WORLD NOW: actualidad con niveles de verificación.",
                "UNANSWERED: preguntas todavía sin resolver.",
                "CREDIBILITY: reputación basada en comportamientos constructivos.",
                "THE DAILY QUESTION: una pregunta diaria para reflexionar.",
                "BEYOND THE HEADLINES y THE ARCHIVE: profundidad y memoria.",
              ]
            : [
                "THE BIG PICTURE: featured editorial content.",
                "THE OTHER SIDE: alternative perspectives on every article.",
                "CRITICAL MODE: critical reading assisted by transparent rules.",
                "WORLD NOW: news with verification levels.",
                "UNANSWERED: questions still unresolved.",
                "CREDIBILITY: reputation based on constructive behaviour.",
                "THE DAILY QUESTION: a daily question to reflect on.",
                "BEYOND THE HEADLINES and THE ARCHIVE: depth and memory.",
              ],
        },
        {
          title: es ? "Lo que no somos" : "What we are not",
          body: es
            ? ["No somos una plataforma de conspiraciones ni de propaganda. Aquí las afirmaciones se cuestionan, se contrastan, se corrigen y se debaten. La verdad no se decide por la popularidad de una publicación."]
            : ["We are not a platform for conspiracies or propaganda. Claims here are questioned, checked, corrected and debated. Truth is not decided by a post's popularity."],
        },
        {
          title: es ? "Estado actual" : "Current status",
          body: es
            ? ["Esta instancia funciona en modo demostración: los perfiles, publicaciones y acontecimientos de ejemplo son ficticios y están marcados como DEMO. Las referencias bibliográficas citadas en los artículos de ejemplo son obras reales."]
            : ["This instance runs in demo mode: sample profiles, posts and events are fictional and marked DEMO. Bibliographic references cited in sample articles are real works."],
        },
      ]}
    >
      <nav className="flex flex-wrap gap-2">
        {[
          ["/manifesto", "The Manifesto"],
          ["/rules", es ? "Normas" : "Rules"],
          ["/transparency", es ? "Transparencia" : "Transparency"],
          ["/credibility", "Credibility"],
          ["/algorithm", es ? "Algoritmo" : "Algorithm"],
          ["/privacy", es ? "Privacidad" : "Privacy"],
          ["/support", es ? "Apoyar" : "Support"],
        ].map(([h, l]) => (
          <Link key={h} href={h} className="btn btn-sm">
            {l}
          </Link>
        ))}
      </nav>
    </InfoPage>
  );
}

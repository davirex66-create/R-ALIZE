import { InfoPage } from "@/components/ui/InfoPage";
import { getLocale } from "@/lib/i18n";

export const metadata = { title: "Algoritmo" };

export default async function AlgorithmPage() {
  const es = (await getLocale()) === "es";
  return (
    <InfoPage
      kicker={es ? "Cómo funciona el algoritmo" : "How the algorithm works"}
      title={es ? "Algoritmo" : "Algorithm"}
      intro={es ? "No está diseñado para maximizar tu tiempo de uso, la indignación ni la polarización. Estas son sus reglas, tal como están en el código." : "It is not designed to maximise your time on site, outrage or polarisation. These are its rules, exactly as they are in the code."}
      sections={[
        {
          title: es ? "Factores de la pestaña «Para ti»" : "“For you” factors",
          list: es
            ? [
                "Actualidad: hasta 40 puntos, decayendo con el tiempo (vida media ≈ 1 día).",
                "Calidad argumentativa: valoraciones «Bien argumentado», «Informativo», «Aporta contexto» y «Me hizo reflexionar», con escala logarítmica para que el volumen no lo sea todo.",
                "Calidad de las fuentes: +8 con fuentes contrastables, +4 parciales o en disputa, −4 si se presenta como información sin fuentes.",
                "Correcciones y actualizaciones recientes: +4.",
                "Contenido en profundidad (artículos e investigaciones): +4. Contrapuntos: +3.",
                "Tus intereses (solo si activas la personalización): comunidad +12, etiquetas hasta +12, lecturas previas hasta +8.",
                "Diversidad: evita rachas de una misma comunidad e intercala perspectivas diferentes si lo permites.",
              ]
            : [
                "Recency: up to 40 points, decaying over time (half-life ≈ 1 day).",
                "Argumentative quality: “Well argued”, “Informative”, “Adds context” and “Made me think” ratings, on a log scale so volume isn't everything.",
                "Source quality: +8 with verifiable sources, +4 partial or disputed, −4 if presented as information without sources.",
                "Recent corrections and updates: +4.",
                "In-depth content (articles, investigations): +4. Counterpoints: +3.",
                "Your interests (only if personalisation is on): community +12, tags up to +12, past reading up to +8.",
                "Diversity: avoids streaks from one community and interleaves different perspectives if you allow it.",
              ],
        },
        {
          title: es ? "Penalizaciones (comportamiento, no opinión)" : "Penalties (behaviour, not opinion)",
          list: es
            ? ["−15 si varias personas distintas reportan spam, estafa, malware o manipulación coordinada.", "−20 si la mayoría de las valoraciones proceden de cuentas creadas hace menos de 24 horas (votos coordinados).", "Una opinión impopular nunca se penaliza por serlo."]
            : ["−15 if several different people report spam, scams, malware or coordinated manipulation.", "−20 if most ratings come from accounts created less than 24 hours earlier (coordinated voting).", "An unpopular opinion is never penalised for being unpopular."],
        },
        {
          title: es ? "Tu control" : "Your control",
          list: es
            ? ["Desactivar la personalización.", "Elegir orden cronológico.", "Configurar intereses y ocultar temas.", "Ver «¿Por qué veo esto?» en cada publicación.", "Restablecer tu historial de recomendaciones.", "Explorar voluntariamente perspectivas diferentes."]
            : ["Turn off personalisation.", "Choose chronological order.", "Set interests and hide topics.", "See “Why am I seeing this?” on each post.", "Reset your recommendation history.", "Voluntarily explore different perspectives."],
        },
        {
          title: es ? "Sin mecanismos adictivos" : "No addictive mechanics",
          body: es ? ["El inicio usa paginación, no desplazamiento infinito. No hay contadores de «likes» ni rachas. Las notificaciones solo informan de respuestas, menciones, seguimientos, fuentes, contrapuntos y decisiones que te afectan."] : ["The home feed uses pagination, not infinite scroll. There are no like counters or streaks. Notifications only cover replies, mentions, follows, sources, counterpoints and decisions affecting you."],
        },
      ]}
    />
  );
}

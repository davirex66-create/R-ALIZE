import { InfoPage } from "@/components/ui/InfoPage";
import { getDict, getLocale } from "@/lib/i18n";

export const metadata = { title: "Credibility" };

export default async function CredibilityPage() {
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const es = locale === "es";
  return (
    <InfoPage
      kicker={es ? "Cómo funciona" : "How it works"}
      title="Credibility"
      intro={t.credibility.intro}
      sections={[
        {
          title: es ? "Qué suma" : "What adds",
          list: es
            ? [
                "+3 por aportar una fuente a cualquier publicación (máx. 15 al día).",
                "+5 por publicar una corrección reconociendo un error (una vez por publicación).",
                "+2 por publicar un contrapunto argumentado.",
                "+2 por actualizar una investigación (máx. 6 al día).",
                "+2 por responder una afirmación cuestionada de tu contenido.",
                "+1 por aportar evidencia con enlace en un comentario (máx. 6 al día).",
                "+1 cuando otra persona valora tu aportación como «Bien argumentado», «Informativo» o «Aporta contexto» (máx. 10 al día; solo cuentan cuentas con más de 24 horas).",
              ]
            : [
                "+3 for adding a source to any post (max 15/day).",
                "+5 for publishing a correction acknowledging a mistake (once per post).",
                "+2 for publishing a reasoned counterpoint.",
                "+2 for updating an investigation (max 6/day).",
                "+2 for addressing a questioned claim in your content.",
                "+1 for adding linked evidence in a comment (max 6/day).",
                "+1 when someone rates your contribution “Well argued”, “Informative” or “Adds context” (max 10/day; only accounts older than 24 hours count).",
              ],
        },
        {
          title: es ? "Qué resta" : "What subtracts",
          list: es
            ? ["−10 por cada sanción de moderación confirmada (ocultación o suspensión). Si la apelación prospera, se elimina.", "«Necesita fuentes» y «Cuestionable» NO restan: sirven para pedir contraste, no para castigar opiniones impopulares."]
            : ["−10 for each upheld moderation sanction (hiding or suspension). Removed if the appeal succeeds.", "“Needs sources” and “Questionable” do NOT subtract: they request checking, they don't punish unpopular opinions."],
        },
        {
          title: es ? "Qué NO mide" : "What it does NOT measure",
          list: es ? ["Popularidad ni número de seguidores.", "Ideología.", "Si pagas una suscripción: el dinero nunca otorga credibilidad.", "Si tienes razón: eso se decide con evidencias, no con puntos."] : ["Popularity or follower count.", "Ideology.", "Whether you pay a subscription: money never grants credibility.", "Whether you are right: that is decided by evidence, not points."],
        },
        {
          title: es ? "Niveles" : "Levels",
          list: t.credibility.levels.map((l, i) => `${i}/4 · ${l} — ${[0, 5, 25, 60, 120][i]}+`),
          body: [t.credibility.disclaimer],
        },
        {
          title: es ? "Recurrir" : "Appeals",
          body: es ? ["Cualquier penalización derivada de una decisión de moderación puede apelarse desde Configuración › Sanciones y apelaciones."] : ["Any penalty resulting from a moderation decision can be appealed from Settings › Sanctions & appeals."],
        },
      ]}
    />
  );
}

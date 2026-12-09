import { InfoPage } from "@/components/ui/InfoPage";
import { getLocale } from "@/lib/i18n";

export const metadata = { title: "Normas" };

export default async function RulesPage() {
  const es = (await getLocale()) === "es";
  return (
    <InfoPage
      kicker={es ? "Normas de la comunidad" : "Community rules"}
      title={es ? "Normas" : "Rules"}
      intro={
        es
          ? "Las opiniones controvertidas y las críticas a gobiernos, empresas, instituciones, religiones, ideologías o sistemas económicos tienen cabida aquí. La libertad de expresión no implica permitir cualquier comportamiento."
          : "Controversial opinions and criticism of governments, companies, institutions, religions, ideologies or economic systems belong here. Freedom of expression does not mean allowing any behaviour."
      }
      sections={[
        {
          title: es ? "Prohibido" : "Not allowed",
          list: es
            ? ["Amenazas reales.", "Acoso dirigido.", "Publicación de información personal privada (doxxing).", "Explotación sexual.", "Contenido ilegal.", "Incitación a la violencia.", "Suplantación de identidad.", "Estafas.", "Spam.", "Manipulación coordinada (votos, cuentas títere, campañas).", "Malware.", "Difusión no consentida de contenido íntimo."]
            : ["Real threats.", "Targeted harassment.", "Publishing private personal information (doxxing).", "Sexual exploitation.", "Illegal content.", "Incitement to violence.", "Impersonation.", "Scams.", "Spam.", "Coordinated manipulation (votes, sock puppets, campaigns).", "Malware.", "Non-consensual sharing of intimate content."],
        },
        {
          title: es ? "Buenas prácticas" : "Good practice",
          list: es
            ? ["Etiqueta la naturaleza de tu contenido: información, opinión, investigación, análisis, testimonio, hipótesis o sátira.", "Aporta fuentes cuando hagas afirmaciones factuales.", "Debate ideas, no ataques a personas.", "Reconoce y corrige tus errores públicamente.", "Discrepar no es motivo de reporte."]
            : ["Label the nature of your content: information, opinion, investigation, analysis, testimony, hypothesis or satire.", "Provide sources when making factual claims.", "Debate ideas, don't attack people.", "Acknowledge and correct your mistakes publicly.", "Disagreement is not a reason to report."],
        },
        {
          title: es ? "Cómo moderamos" : "How we moderate",
          list: es
            ? [
                "Contexto antes que eliminación: ante información cuestionada se añaden notas, fuentes y correcciones.",
                "Cada decisión tiene un motivo público y cita la norma aplicada.",
                "Los moderadores no pueden modificar el texto de otra persona.",
                "Nadie modera su propio contenido.",
                "Toda decisión puede apelarse; la apelación la revisa una persona distinta de quien decidió.",
                "Las decisiones se publican en el registro de transparencia.",
                "Advertencias de contenido sensible para temas delicados. No se usan imágenes de sufrimiento como reclamo.",
              ]
            : [
                "Context before removal: disputed information gets notes, sources and corrections.",
                "Every decision has a public reason and cites the rule applied.",
                "Moderators cannot modify another person's text.",
                "Nobody moderates their own content.",
                "Every decision can be appealed; appeals are reviewed by someone other than the original decision-maker.",
                "Decisions are published in the transparency log.",
                "Sensitive content warnings for delicate topics. Images of suffering are never used as bait.",
              ],
        },
        {
          title: es ? "Anonimato" : "Anonymity",
          body: es
            ? ["Puedes publicar con tu perfil, con un seudónimo o de forma anónima. El anonimato es público, no absoluto: la plataforma conserva internamente la autoría para poder aplicar estas normas y cumplir obligaciones legales. No prometemos un anonimato absoluto."]
            : ["You can post with your profile, a pseudonym or anonymously. Anonymity is public, not absolute: the platform keeps authorship internally to enforce these rules and meet legal obligations. We do not promise absolute anonymity."],
        },
      ]}
    />
  );
}

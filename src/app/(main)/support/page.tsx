import { InfoPage } from "@/components/ui/InfoPage";
import { getLocale } from "@/lib/i18n";

export const metadata = { title: "Apoyar" };

export default async function SupportPage() {
  const es = (await getLocale()) === "es";
  return (
    <InfoPage
      kicker={es ? "Independencia" : "Independence"}
      title={es ? "Apoyar" : "Support"}
      intro={es ? "RƎALIZE. no quiere depender de publicidad invasiva ni de vender datos. Estas son las vías de financiación previstas." : "RƎALIZE. does not want to depend on invasive advertising or selling data. These are the planned funding routes."}
      sections={[
        {
          title: es ? "Vías previstas" : "Planned routes",
          list: es
            ? ["Donaciones voluntarias.", "Suscripciones opcionales y membresías de apoyo.", "Financiación comunitaria de investigaciones concretas.", "Herramientas profesionales para periodistas.", "Publicidad contextual, siempre claramente identificada y sin usar tus datos personales."]
            : ["Voluntary donations.", "Optional subscriptions and supporter memberships.", "Crowdfunding for specific investigations.", "Professional tools for journalists.", "Contextual advertising, always clearly labelled and never using your personal data."],
        },
        {
          title: es ? "Reglas que no se negocian" : "Non-negotiable rules",
          list: es
            ? ["Pagar nunca otorga más credibilidad ni más visibilidad a tus opiniones.", "Las funciones esenciales de participación nunca estarán detrás de un pago.", "La independencia editorial está separada de los intereses económicos."]
            : ["Paying never grants more credibility or visibility to your opinions.", "Essential participation features will never be paywalled.", "Editorial independence is kept separate from financial interests."],
        },
        {
          title: es ? "Estado" : "Status",
          body: es ? ["Los pagos todavía no están implementados: requieren una pasarela de pago y una entidad legal. Esta página describe el compromiso, no una función activa."] : ["Payments are not implemented yet: they require a payment provider and a legal entity. This page describes the commitment, not an active feature."],
        },
      ]}
    />
  );
}

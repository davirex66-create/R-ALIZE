import { InfoPage } from "@/components/ui/InfoPage";
import { getLocale } from "@/lib/i18n";

export const metadata = { title: "Privacidad" };

export default async function PrivacyPage() {
  const es = (await getLocale()) === "es";
  return (
    <InfoPage
      kicker={es ? "Privacidad" : "Privacy"}
      title={es ? "Privacidad" : "Privacy"}
      intro={es ? "Recogemos lo mínimo necesario para que la plataforma funcione y sea segura. No vendemos tus datos." : "We collect the minimum needed for the platform to work and be safe. We don't sell your data."}
      sections={[
        {
          title: es ? "Qué guardamos" : "What we store",
          list: es
            ? ["Nombre de usuario y nombre visible (pueden ser seudónimos; nunca pedimos tu nombre legal).", "Correo electrónico, solo si lo das, para recuperar la cuenta.", "Contraseña cifrada con scrypt (no podemos leerla).", "Tu contenido, valoraciones, guardados, seguimientos y mensajes.", "Sesiones: un identificador cifrado y el navegador desde el que entras.", "Afinidad por comunidades, solo si activas la personalización (puedes borrarla)."]
            : ["Username and display name (they can be pseudonyms; we never ask for your legal name).", "Email, only if you give it, for account recovery.", "Password hashed with scrypt (we cannot read it).", "Your content, ratings, saves, follows and messages.", "Sessions: a hashed identifier and the browser you use.", "Community affinity, only if personalisation is on (you can delete it)."],
        },
        {
          title: es ? "Anonimato" : "Anonymity",
          body: es
            ? ["Las publicaciones anónimas muestran un identificador por hilo derivado criptográficamente (HMAC), distinto en cada hilo, para que no se pueda rastrear tu actividad entre conversaciones. Internamente conservamos la autoría para aplicar las normas contra el abuso y atender requerimientos legales válidos. Por eso no prometemos anonimato absoluto."]
            : ["Anonymous posts show a cryptographically derived per-thread identifier (HMAC), different in every thread, so your activity cannot be tracked across conversations. Internally we keep authorship to enforce anti-abuse rules and respond to valid legal requests. That is why we don't promise absolute anonymity."],
        },
        {
          title: es ? "Tus derechos (RGPD)" : "Your rights (GDPR)",
          list: es
            ? ["Acceso y portabilidad: descarga todos tus datos en JSON desde Configuración › Tus datos.", "Supresión: elimina tu cuenta y tus datos personales desde el mismo lugar.", "Rectificación: edita tu perfil cuando quieras.", "Oposición a la personalización: desactívala en Configuración › Recomendaciones."]
            : ["Access and portability: download all your data as JSON from Settings › Your data.", "Erasure: delete your account and personal data from the same place.", "Rectification: edit your profile anytime.", "Objection to personalisation: turn it off in Settings › Recommendations."],
        },
        {
          title: es ? "Lo que no hacemos" : "What we don't do",
          list: es ? ["No vendemos datos personales.", "No usamos tus datos para publicidad dirigida.", "No usamos cookies de terceros para rastrearte: solo cookies técnicas (sesión, idioma, tema)."] : ["We don't sell personal data.", "We don't use your data for targeted advertising.", "We don't use third-party tracking cookies: only technical cookies (session, language, theme)."],
        },
      ]}
    />
  );
}

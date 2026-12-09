import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/components/I18nProvider";
import { getDict, getLocale, getTheme } from "@/lib/i18n";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "RƎALIZE. — Question everything.", template: "%s · RƎALIZE." },
  description:
    "Plataforma independiente de periodismo ciudadano, investigación colectiva, debate y pensamiento crítico. The world is not what it seems.",
  applicationName: "RƎALIZE.",
  openGraph: {
    type: "website",
    siteName: "RƎALIZE.",
    title: "RƎALIZE. — Question everything.",
    description: "Read. Question. Investigate. Understand.",
  },
  twitter: { card: "summary_large_image", title: "RƎALIZE.", description: "Question everything." },
  icons: { icon: "/icon.svg" },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080808" },
    { media: "(prefers-color-scheme: light)", color: "#faf8f3" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, theme, t] = await Promise.all([getLocale(), getTheme(), getDict()]);
  return (
    <html lang={locale} data-theme={theme}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=Space+Grotesk:wght@500;700&display=swap"
        />
      </head>
      <body>
        <a href="#main" className="skip-link">
          {locale === "es" ? "Saltar al contenido" : "Skip to content"}
        </a>
        <I18nProvider t={t} locale={locale}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import { frFR } from "@clerk/localizations";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { Pwa } from "@/components/pwa/pwa";
import "./globals.css";

// Outfit, police variable : un seul fichier pour toutes les graisses.
const outfit = localFont({
  src: "./fonts/outfit-latin-wght-normal.woff2",
  variable: "--font-outfit",
  weight: "100 900",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return {
    title: { default: t("nom"), template: `%s · ${t("nom")}` },
    description: t("description"),
    // Sur iPhone, ouvre l'application installée sans la barre de Safari.
    appleWebApp: { capable: true, title: t("nomCourt"), statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: "#12392E",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const { panne, ui } = await getMessages();
  return (
    // Connexion sur /sign-in ; après toute connexion, /after-sign-in envoie chacun vers son espace.
    <ClerkProvider
      localization={frFR}
      signInUrl="/sign-in"
      signInForceRedirectUrl="/after-sign-in"
      afterSignOutUrl="/"
    >
      <html lang={locale} data-theme="fadidi" className={outfit.variable}>
        <body className="min-h-dvh bg-base-100 text-base-content antialiased">
          <Pwa />
          {/* Textes de app/error.tsx ; chaque espace fournit ensuite les siens. */}
          <NextIntlClientProvider messages={{ panne, ui }}>{children}</NextIntlClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { getLocale, getTranslations } from "next-intl/server";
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
  return (
    <html lang={locale} data-theme="fadidi" className={outfit.variable}>
      <body className="min-h-dvh bg-base-100 text-base-content antialiased">{children}</body>
    </html>
  );
}

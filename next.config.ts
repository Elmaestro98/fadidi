import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Le plugin lit la configuration des textes dans i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

// Service worker (app/sw.ts), fabriqué par « npm run build » seulement. Rien n'est préchargé d'office.
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV !== "production",
  register: false,
  reloadOnOnline: false,
  globPublicPatterns: [],
  exclude: [() => true],
});

/** Protections demandées au navigateur, sur toutes les pages. */
const PROTECTIONS = [
  // Personne ne peut afficher Fadidi dans une fausse page pour faire cliquer un gérant.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers: PROTECTIONS },
    // L'adresse contient un jeton de connexion : elle n'est jamais transmise à un autre site.
    { source: "/token", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
  ],
  // Bibliothèques des exports : chargées telles quelles par le serveur, sans passer par l'assembleur de Next.js.
  serverExternalPackages: ["jspdf", "jspdf-autotable", "write-excel-file"],
};

export default withSerwist(withNextIntl(nextConfig));

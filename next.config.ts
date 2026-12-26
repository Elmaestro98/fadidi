import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Le plugin lit la configuration des textes dans i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // Bibliothèques des exports : chargées telles quelles par le serveur, sans passer par l'assembleur de Next.js.
  serverExternalPackages: ["jspdf", "jspdf-autotable", "write-excel-file"],
};

export default withNextIntl(nextConfig);

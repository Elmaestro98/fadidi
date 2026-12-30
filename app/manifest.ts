import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

// Manifeste PWA (cahier, section 7.5). Service worker : app/sw.ts.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations("app");
  return {
    name: t("nom"),
    short_name: t("nomCourt"),
    description: t("description"),
    lang: "fr",
    id: "/",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#12392E",
    background_color: "#FBF3E7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import { getRequestConfig } from "next-intl/server";

/**
 * Configuration de next-intl, sans préfixe de langue dans les adresses.
 * V1 : français seulement. Le choix de langue (wolof, anglais) viendra du profil
 * de l'utilisateur ; il suffira alors de lire sa préférence ici.
 */
export default getRequestConfig(async () => {
  const locale = "fr";
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
    // Heure de Dakar, identique à UTC, sans heure d'été.
    timeZone: "Africa/Dakar",
  };
});

import type messages from "./messages/fr.json";

// next-intl connaît la liste des textes : une clé inconnue est une erreur de type.
declare module "next-intl" {
  interface AppConfig {
    Messages: typeof messages;
  }
}

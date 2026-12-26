/** Motifs proposés au serveur (F-24). Fichier à part : le téléphone n'a pas besoin de charger Zod. */
export const MOTIFS_ANNULATION = ["mauvaisClient", "doublon", "nonServi", "autre"] as const;
export const DELAI_ANNULATION_MS = 5 * 60_000;

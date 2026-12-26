/** Contenu d'un export, avant sa mise en forme en PDF ou en Excel. */
export type Valeur = string | number | Date | null;

export type Colonne = {
  titre: string;
  genre: "texte" | "date" | "heure" | "nombre" | "montant";
  /** En caractères ; sert de proportion dans le PDF. */
  largeur: number;
};

export type Tableau = {
  titre: string;
  restaurant: string;
  /** « Du 1 au 31 décembre 2026 » ou « Au 26 décembre 2026 ». */
  periode: string;
  /** « Créé le … par … ». */
  creation: string;
  colonnes: Colonne[];
  lignes: Valeur[][];
  /** Totaux ; `montant` ajoute FCFA. */
  resume: { nom: string; valeur: number; montant?: boolean }[];
};

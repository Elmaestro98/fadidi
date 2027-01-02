/** Réponse de /api/scan, partagée entre le serveur et l'écran du scanner. */
export type MotifRefus =
  | "codeInvalide"
  | "codePerime"
  | "codeUtilise"
  | "telephoneBloque"
  | "autreRestaurant"
  | "aucun"
  | "expire"
  | "pause"
  | "ferme"
  | "creneau"
  | "maxParJour"
  | "epuise"
  | "tropVite";

export type ReponseScan =
  | { ok: true; repasId: string; nom: string; formule: string; /** Null : repas illimités. */ restants: number | null; total: number | null; /** Plat choisi d'avance par le client, s'il y en a un. */ plat: string | null; /** Photo du client prise par ce restaurant. */ photo: string | null; /** Le client n'a pas fini de payer. Sans montant : le serveur n'a pas à le connaître. */ doit: boolean }
  | { ok: false; motif: MotifRefus; nom?: string; /** Date ou heure utile au motif, déjà mise en forme. */ quand?: string };

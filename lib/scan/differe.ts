import { DUREE_FENETRE_MS, lireJeton } from "@/lib/qr/jeton";

/*
 * Scans sans réseau (F-22). Ce fichier sert des deux côtés et ne contient aucun secret : le téléphone fait les
 * contrôles possibles sans connexion, le serveur refait ensuite toutes les vérifications du cahier 5.4.
 */

/** Scans gardés au plus dans un téléphone (cahier 7.2). */
export const FILE_MAX = 200;
/** Au-delà, un scan gardé dans un téléphone n'est plus accepté par le serveur. */
export const RETARD_MAX_MS = 48 * 60 * 60_000;

/** Heure du scan d'après le code lui-même : elle est signée, le téléphone du serveur ne peut pas la choisir. */
export const instantDuCode = (fenetre: number) => new Date(fenetre * DUREE_FENETRE_MS);

/** Côté serveur : le code vient-il d'un scan passé, mais pas trop ancien ? */
export function retardAccepte(fenetre: number, maintenantMs: number): boolean {
  const retard = maintenantMs - fenetre * DUREE_FENETRE_MS;
  return retard >= 0 && retard <= RETARD_MAX_MS;
}

export type ControleLocal = { ok: true; cle: string; appareilId: string } | { ok: false; motif: "codeInvalide" | "autreRestaurant" | "codePerime" };

/**
 * Côté téléphone, sans réseau : est-ce un code Fadidi de ce restaurant, affiché en ce moment ? Une photo
 * ancienne est refusée. Une tranche de marge de chaque côté, car les deux téléphones n'ont pas la même heure.
 */
export function controlerSansReseau(code: string, restaurantId: string, maintenantMs: number): ControleLocal {
  const jeton = lireJeton(code);
  if (!jeton) return { ok: false, motif: "codeInvalide" };
  if (jeton.restaurantId !== restaurantId) return { ok: false, motif: "autreRestaurant" };
  const age = Math.floor(maintenantMs / DUREE_FENETRE_MS) - jeton.fenetre;
  if (age < -1 || age > 2) return { ok: false, motif: "codePerime" };
  return { ok: true, cle: `${jeton.appareilId}:${jeton.fenetre}`, appareilId: jeton.appareilId };
}

import type { StatutRestaurant } from "@prisma/client";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { doitPayer } from "@/lib/admin/facturation";
import { slugifier } from "@/lib/admin/validation";

/** Sans repas depuis ce nombre de jours, un restaurant actif est sans doute en train d'abandonner Fadidi. */
export const JOURS_SANS_REPAS = 7;

type Suivi = { statut: StatutRestaurant; createdAt: Date; dernierRepas: Date | null };

/** Restaurant à appeler : actif, plus tout neuf, et aucun repas depuis 7 jours. */
export function estAsurveiller({ statut, createdAt, dernierRepas }: Suivi, jourJ: Date = aujourdhui()): boolean {
  return statut === "ACTIF" && (dernierRepas ?? createdAt) < ajouterJours(jourJ, -JOURS_SANS_REPAS);
}

/** Valeurs du paramètre ?filter= de la liste des restaurants. */
export const FILTRES_RESTAURANTS = ["all", "active", "late", "callback", "idle", "suspended"] as const;
export type FiltreRestaurants = (typeof FILTRES_RESTAURANTS)[number];

type Ligne = Suivi & { nom: string; gerants: string[]; essaiJusquau: Date | null; payeJusquau: Date | null; aRappeler: boolean };

/** Filtre et recherche par nom de restaurant ou de gérant, sans tenir compte des accents ni des majuscules. */
export function filtrerRestaurants<R extends Ligne>(restaurants: R[], filtre: FiltreRestaurants, recherche: string, jourJ: Date = aujourdhui()): R[] {
  const voulu = slugifier(recherche);
  return restaurants.filter((r) => {
    if (filtre === "active" && r.statut !== "ACTIF") return false;
    if (filtre === "suspended" && r.statut !== "SUSPENDU") return false;
    if (filtre === "late" && !doitPayer(r, jourJ)) return false;
    if (filtre === "callback" && !r.aRappeler) return false;
    if (filtre === "idle" && !estAsurveiller(r, jourJ)) return false;
    return [r.nom, ...r.gerants].some((n) => slugifier(n).includes(voulu));
  });
}

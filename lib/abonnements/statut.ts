import type { StatutAbonnement } from "@prisma/client";
import { aujourdhui } from "@/lib/dates";

type Etat = { statut: StatutAbonnement; dateDebut: Date; dateFin: Date };

/** A_VENIR n'existe pas en base : c'est un renouvellement payé qui n'a pas encore commencé. */
export type StatutReel = StatutAbonnement | "A_VENIR";

/**
 * Statut réel d'un abonnement. En base, ACTIF reste écrit après la date de fin : c'est la date qui
 * fait foi (cahier 5.2). Toujours passer par ici pour l'affichage, et filtrer aussi sur dateFin en requête.
 */
export function statutReel({ statut, dateDebut, dateFin }: Etat, jourJ: Date = aujourdhui()): StatutReel {
  if (statut !== "ACTIF") return statut;
  if (dateFin < jourJ) return "EXPIRE";
  return dateDebut > jourJ ? "A_VENIR" : "ACTIF";
}

/**
 * Abonnement à montrer en premier : l'actif qui expire le plus tôt, car c'est lui que le scan
 * décompte (cahier 5.2) ; à défaut, le prochain à commencer, puis le dernier terminé. Null s'il n'y en a aucun.
 */
export function abonnementCourant<T extends Etat>(abonnements: T[], jourJ: Date = aujourdhui()): T | null {
  const parFin = [...abonnements].sort((a, b) => a.dateFin.getTime() - b.dateFin.getTime());
  return parFin.find((a) => statutReel(a, jourJ) === "ACTIF") ?? parFin.find((a) => statutReel(a, jourJ) === "A_VENIR") ?? parFin.at(-1) ?? null;
}

/** Une correction n'a de sens que sur un compteur encore utilisable : non annulé et non expiré. */
export function estCorrigeable(a: Etat & { repasRestants: number | null }, jourJ: Date = aujourdhui()): boolean {
  const statut = statutReel(a, jourJ);
  return a.repasRestants !== null && a.dateFin >= jourJ && (statut === "ACTIF" || statut === "A_VENIR" || statut === "EPUISE");
}

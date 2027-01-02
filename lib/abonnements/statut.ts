import type { StatutAbonnement } from "@prisma/client";
import { pauseDuJour, type PeriodePause } from "@/lib/abonnements/pause-regles";
import { aujourdhui } from "@/lib/dates";

type Etat = { statut: StatutAbonnement; dateDebut: Date; dateFin: Date; /** Pauses non annulées : sans elles, un abonnement en pause paraît ACTIF. */ pauses?: PeriodePause[] };

/** Absents de la base. A_VENIR : renouvellement payé, pas encore commencé. EN_PAUSE : une pause couvre ce jour (F-10). */
export type StatutReel = StatutAbonnement | "A_VENIR" | "EN_PAUSE";

/**
 * Statut réel d'un abonnement. En base, ACTIF reste écrit après la date de fin : c'est la date qui
 * fait foi (cahier 5.2). Toujours passer par ici pour l'affichage, et filtrer aussi sur dateFin en requête.
 */
export function statutReel({ statut, dateDebut, dateFin, pauses }: Etat, jourJ: Date = aujourdhui()): StatutReel {
  if (statut !== "ACTIF") return statut;
  if (dateFin < jourJ) return "EXPIRE";
  if (dateDebut > jourJ) return "A_VENIR";
  return pauseDuJour(pauses, jourJ) ? "EN_PAUSE" : "ACTIF";
}

/**
 * Abonnement à montrer en premier : l'actif qui expire le plus tôt, car c'est lui que le scan
 * décompte (cahier 5.2) ; à défaut, celui en pause, le prochain à commencer, puis le dernier terminé. Null s'il n'y en a aucun.
 */
export function abonnementCourant<T extends Etat>(abonnements: T[], jourJ: Date = aujourdhui()): T | null {
  const parFin = [...abonnements].sort((a, b) => a.dateFin.getTime() - b.dateFin.getTime());
  return parFin.find((a) => statutReel(a, jourJ) === "ACTIF") ?? parFin.find((a) => statutReel(a, jourJ) === "EN_PAUSE") ?? parFin.find((a) => statutReel(a, jourJ) === "A_VENIR") ?? parFin.at(-1) ?? null;
}

/** Une correction n'a de sens que sur un compteur encore utilisable : non annulé et non expiré. */
export function estCorrigeable(a: Etat & { repasRestants: number | null }, jourJ: Date = aujourdhui()): boolean {
  const statut = statutReel(a, jourJ);
  return a.repasRestants !== null && a.dateFin >= jourJ && (statut === "ACTIF" || statut === "EN_PAUSE" || statut === "A_VENIR" || statut === "EPUISE");
}

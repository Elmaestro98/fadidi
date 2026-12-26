import type { StatutAbonnement } from "@prisma/client";
import { aujourdhui } from "@/lib/dates";

type Etat = { statut: StatutAbonnement; dateFin: Date };

/**
 * Statut réel d'un abonnement. En base, ACTIF reste écrit après la date de fin : c'est la date qui
 * fait foi (cahier 5.2). Toujours passer par ici pour l'affichage, et filtrer aussi sur dateFin en requête.
 */
export function statutReel({ statut, dateFin }: Etat, jourJ: Date = aujourdhui()): StatutAbonnement {
  return statut === "ACTIF" && dateFin < jourJ ? "EXPIRE" : statut;
}

/**
 * Abonnement à montrer en premier : l'actif qui expire le plus tôt, car c'est lui que le scan
 * décompte (cahier 5.2) ; à défaut, le dernier terminé. Null s'il n'y en a aucun.
 */
export function abonnementCourant<T extends Etat>(abonnements: T[], jourJ: Date = aujourdhui()): T | null {
  const parFin = [...abonnements].sort((a, b) => a.dateFin.getTime() - b.dateFin.getTime());
  return parFin.find((a) => statutReel(a, jourJ) === "ACTIF") ?? parFin.at(-1) ?? null;
}

/** Une correction n'a de sens que sur un compteur encore utilisable : non annulé et non expiré. */
export function estCorrigeable(a: Etat & { repasRestants: number | null }, jourJ: Date = aujourdhui()): boolean {
  const statut = statutReel(a, jourJ);
  return a.repasRestants !== null && a.dateFin >= jourJ && (statut === "ACTIF" || statut === "EPUISE");
}

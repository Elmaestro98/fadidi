import type { PeriodePause } from "@/lib/abonnements/pause-regles";
import type { Creneau } from "@prisma/client";
import { ajouterJours, ecartJours, jour } from "@/lib/dates";
import { calculerDateFin, type FermetureCalcul } from "@/lib/fermetures/calcul";

export type AbonnementARecalculer = {
  id: string;
  clientId: string;
  dateDebut: Date;
  dateFin: Date;
  dureeJours: number;
  creneaux: Creneau[];
  /** Pauses non annulées. */
  pauses?: PeriodePause[];
  /** Pauses après le changement, si ce sont elles qui changent. */
  pausesApres?: PeriodePause[];
};

export type Changement = { id: string; ancienneFin: Date; nouvelleFin: Date; nouveauDebut: Date; jours: number };

/**
 * Nouvelles dates des abonnements quand la liste des fermetures confirmées, ou les pauses d'un abonnement, changent (cahier 5.6).
 * On n'applique que la différence entre avant et après : la date en base reste la référence.
 *
 * Un renouvellement pas encore commencé, qui suit de près un abonnement dont la fin bouge, est décalé
 * d'autant : sinon le client perdrait sur le second le jour gagné sur le premier.
 */
export function recalculer(abonnements: AbonnementARecalculer[], avant: FermetureCalcul[], apres: FermetureCalcul[], jourJ: Date): Changement[] {
  const parClient = new Map<string, AbonnementARecalculer[]>();
  for (const a of abonnements) parClient.set(a.clientId, [...(parClient.get(a.clientId) ?? []), a]);

  const changements: Changement[] = [];
  for (const siens of parClient.values()) {
    // Ancienne fin → nouvelle fin (la plus tardive si deux abonnements finissaient le même jour).
    const fins = new Map<number, Date>();
    for (const a of siens.sort((x, y) => x.dateDebut.getTime() - y.dateDebut.getTime())) {
      let debut = jour(a.dateDebut);
      const finPrecedente = debut > jourJ ? fins.get(ajouterJours(debut, -1).getTime()) : undefined;
      if (finPrecedente) {
        const suite = ajouterJours(finPrecedente, 1);
        debut = suite < jourJ ? jourJ : suite;
      }

      const base = { dureeJours: a.dureeJours, creneaux: a.creneaux };
      const finAvant = calculerDateFin({ ...base, dateDebut: a.dateDebut, fermetures: avant, pauses: a.pauses }).dateFin;
      const finApres = calculerDateFin({ ...base, dateDebut: debut, fermetures: apres, pauses: a.pausesApres ?? a.pauses }).dateFin;
      const jours = ecartJours(finAvant, finApres);
      const nouvelleFin = ajouterJours(a.dateFin, jours);

      const cle = jour(a.dateFin).getTime();
      const deja = fins.get(cle);
      if (!deja || deja < nouvelleFin) fins.set(cle, nouvelleFin);
      if (jours !== 0 || debut.getTime() !== jour(a.dateDebut).getTime()) {
        changements.push({ id: a.id, ancienneFin: a.dateFin, nouvelleFin, nouveauDebut: debut, jours });
      }
    }
  }
  return changements;
}

import { pauseDuJour, type PeriodePause } from "@/lib/abonnements/pause-regles";
import type { Creneau } from "@prisma/client";
import { ajouterJours, jour } from "@/lib/dates";

/** Ce dont le calcul a besoin d'une fermeture confirmée. */
export type FermetureCalcul = {
  id: string;
  dateDebut: Date;
  /** Inclus. */
  dateFin: Date;
  creneaux: Creneau[];
};

export type ResultatDateFin = {
  /** Dernier jour valable, inclus. */
  dateFin: Date;
  /** Jours ajoutés, par fermeture (pour écrire les lignes Prolongation). */
  joursParFermeture: Map<string, number>;
  /** Total des jours ajoutés. */
  joursAjoutes: number;
};

/**
 * Un jour est-il fermé pour cet abonnement ? Oui seulement si TOUS ses créneaux autorisés sont fermés
 * ce jour-là (cahier 5.6) : une formule midi et soir n'est pas prolongée si seul le midi est fermé.
 * Renvoie la fermeture responsable (la première qui ferme un créneau de l'abonnement), ou null.
 */
export function fermeturePourJour(date: Date, creneauxAbonnement: Creneau[], fermetures: FermetureCalcul[]): string | null {
  const d = jour(date).getTime();
  const couvrantes = fermetures.filter((f) => jour(f.dateDebut).getTime() <= d && d <= jour(f.dateFin).getTime());
  if (couvrantes.length === 0) return null;
  const fermes = new Set(couvrantes.flatMap((f) => f.creneaux));
  if (!creneauxAbonnement.every((c) => fermes.has(c))) return null;
  return couvrantes.find((f) => f.creneaux.some((c) => creneauxAbonnement.includes(c)))?.id ?? null;
}

/**
 * Date de fin d'un abonnement (cahier 5.2 et 5.6) : début + durée − 1, puis un jour de plus pour chaque
 * jour fermé dans la période. La période s'allonge au fur et à mesure : une fermeture qui tombe dans les
 * jours ajoutés compte aussi. Les fermetures passées en paramètre doivent être CONFIRMÉES.
 * Un jour de pause compte de même, une seule fois si le restaurant est aussi fermé.
 */
export function calculerDateFin(params: {
  dateDebut: Date;
  dureeJours: number;
  creneaux: Creneau[];
  fermetures: FermetureCalcul[];
  pauses?: PeriodePause[];
}): ResultatDateFin {
  const { dateDebut, dureeJours, creneaux, fermetures, pauses } = params;
  if (!Number.isInteger(dureeJours) || dureeJours <= 0) throw new Error("Durée invalide");

  let dateFin = ajouterJours(dateDebut, dureeJours - 1);
  const joursParFermeture = new Map<string, number>();
  let joursAjoutes = 0;

  for (let d = jour(dateDebut); d.getTime() <= dateFin.getTime(); d = ajouterJours(d, 1)) {
    if (pauseDuJour(pauses, d)) {
      dateFin = ajouterJours(dateFin, 1);
      joursAjoutes += 1;
      continue;
    }
    const responsable = fermeturePourJour(d, creneaux, fermetures);
    if (responsable) {
      dateFin = ajouterJours(dateFin, 1);
      joursAjoutes += 1;
      joursParFermeture.set(responsable, (joursParFermeture.get(responsable) ?? 0) + 1);
    }
  }
  return { dateFin, joursParFermeture, joursAjoutes };
}

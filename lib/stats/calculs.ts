import { ajouterJours, ecartJours, jour } from "@/lib/dates";

/** Chiffres d'un jour. `encaisse` : remboursements déduits, en FCFA. */
export type JourStat = { jour: Date; repas: number; encaisse: number; ventes: number };

/** Une ligne par jour, de `debut` à `fin` inclus ; des zéros pour un jour sans ligne. */
export function serieParJour(debut: Date, fin: Date, lignes: JourStat[]): JourStat[] {
  const parJour = new Map(lignes.map((l) => [jour(l.jour).getTime(), l]));
  return Array.from({ length: ecartJours(debut, fin) + 1 }, (_, i) => {
    const j = ajouterJours(debut, i);
    return { repas: 0, encaisse: 0, ventes: 0, ...parJour.get(j.getTime()), jour: j };
  });
}

export const somme = (valeurs: number[]) => valeurs.reduce((a, b) => a + b, 0);

type JourRepas = Pick<JourStat, "jour" | "repas">;
const servis = (serie: JourRepas[]) => serie.filter((j) => j.repas > 0);

/** Moyenne arrondie des jours où au moins un repas a été servi : un jour fermé ne la fait pas baisser. Null si aucun. */
export function moyenneParJourServi(serie: JourRepas[]): number | null {
  const jours = servis(serie);
  return jours.length === 0 ? null : Math.round(somme(jours.map((j) => j.repas)) / jours.length);
}

/** Moyenne de repas par jour de la semaine, du lundi (1) au dimanche (7), sur les jours servis. */
export function moyenneParJourSemaine(serie: JourRepas[]): { rang: number; repas: number }[] {
  return [1, 2, 3, 4, 5, 6, 7].map((rang) => ({ rang, repas: moyenneParJourServi(serie.filter((j) => (j.jour.getUTCDay() || 7) === rang)) ?? 0 }));
}

type Heure = { heure: number; repas: number };

/** Repas d'aujourd'hui et moyenne habituelle, heure par heure, sans trou entre la première et la dernière. */
export function comparerHeures(aujourdhui: Heure[], passees: Heure[], joursServis: number): { heure: number; aujourdhui: number; habitude: number }[] {
  const heures = [...aujourdhui, ...passees].map((h) => h.heure);
  if (heures.length === 0) return [];
  const debut = Math.min(...heures);
  const lire = (lignes: Heure[], heure: number) => lignes.find((l) => l.heure === heure)?.repas ?? 0;
  return Array.from({ length: Math.max(...heures) - debut + 1 }, (_, i) => {
    const heure = debut + i;
    return { heure, aujourdhui: lire(aujourdhui, heure), habitude: joursServis > 0 ? Math.round((lire(passees, heure) / joursServis) * 10) / 10 : 0 };
  });
}

/** Évolution en % des 7 dernières valeurs par rapport aux 7 d'avant. Null si l'une des semaines est vide. */
export function tendanceSemaine(joursFinis: number[]): number | null {
  const derniere = somme(joursFinis.slice(-7));
  const avant = somme(joursFinis.slice(-14, -7));
  return avant > 0 && derniere > 0 ? Math.round(((derniere - avant) / avant) * 100) : null;
}

type LignePaiement = { moyen: string; nature: "ENCAISSEMENT" | "REMBOURSEMENT"; montant: number };

/** Encaissé, remboursements déduits, au total et par moyen de paiement (FCFA entiers). */
export function resumerPaiements(lignes: LignePaiement[]) {
  const parMoyen = new Map<string, number>();
  let rembourse = 0;
  for (const { moyen, nature, montant } of lignes) {
    if (nature === "REMBOURSEMENT") rembourse += montant;
    parMoyen.set(moyen, (parMoyen.get(moyen) ?? 0) + (nature === "REMBOURSEMENT" ? -montant : montant));
  }
  return { total: somme([...parMoyen.values()]), rembourse, parMoyen };
}

import type { MotifFermeture } from "@prisma/client";
import { ajouterJours } from "@/lib/dates";

type Definition = { cle: string; nom: string; motif: MotifFermeture; mois: number; jour: number; lunaire: boolean };

/**
 * Fêtes qui ferment souvent les restaurants (cahier 5.6). Les dates lunaires sont calculées avec le
 * calendrier musulman de l'ordinateur : elles sont APPROCHÉES (un ou deux jours d'écart selon la lune et
 * les communautés), et ne ferment jamais rien sans l'accord du gérant.
 */
const FETES: Definition[] = [
  { cle: "jour-de-l-an", nom: "Jour de l'an", motif: "FETE_NATIONALE", mois: 1, jour: 1, lunaire: false },
  { cle: "independance", nom: "Fête de l'Indépendance", motif: "FETE_NATIONALE", mois: 4, jour: 4, lunaire: false },
  { cle: "travail", nom: "Fête du Travail", motif: "FETE_NATIONALE", mois: 5, jour: 1, lunaire: false },
  { cle: "noel", nom: "Noël", motif: "FETE_RELIGIEUSE", mois: 12, jour: 25, lunaire: false },
  { cle: "tamkharit", nom: "Tamkharit", motif: "FETE_RELIGIEUSE", mois: 1, jour: 10, lunaire: true },
  { cle: "magal", nom: "Grand Magal de Touba", motif: "FETE_RELIGIEUSE", mois: 2, jour: 18, lunaire: true },
  { cle: "gamou", nom: "Gamou", motif: "FETE_RELIGIEUSE", mois: 3, jour: 12, lunaire: true },
  { cle: "korite", nom: "Korité", motif: "FETE_RELIGIEUSE", mois: 10, jour: 1, lunaire: true },
  { cle: "tabaski", nom: "Tabaski", motif: "FETE_RELIGIEUSE", mois: 12, jour: 10, lunaire: true },
];

export type Fete = { id: string; nom: string; motif: MotifFermeture; date: Date; approchee: boolean };

const lunaire = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { timeZone: "UTC", month: "numeric", day: "numeric" });

function jourLunaire(date: Date) {
  const parties = lunaire.formatToParts(date);
  const lire = (type: string) => Number(parties.find((p) => p.type === type)?.value);
  return { mois: lire("month"), jour: lire("day") };
}

/** Fêtes des 12 mois qui suivent ce jour, dans l'ordre. */
export function fetesAVenir(jourJ: Date): Fete[] {
  const fetes: Fete[] = [];
  for (let n = 1; n <= 365; n++) {
    const date = ajouterJours(jourJ, n);
    const lune = jourLunaire(date);
    for (const f of FETES) {
      const [mois, jour] = f.lunaire ? [lune.mois, lune.jour] : [date.getUTCMonth() + 1, date.getUTCDate()];
      if (mois === f.mois && jour === f.jour) {
        fetes.push({ id: `${f.cle}:${date.toISOString().slice(0, 10)}`, nom: f.nom, motif: f.motif, date, approchee: f.lunaire });
      }
    }
  }
  return fetes;
}

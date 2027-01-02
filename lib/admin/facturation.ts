import { z } from "zod";
import { ajouterJours, aujourdhui, ecartJours } from "@/lib/dates";
import { lireJour } from "@/lib/fermetures/validation";

/*
 * Carnet des paiements des restaurants à Fadidi. Fadidi n'encaisse rien et ne suspend personne : le super-admin
 * note ce qu'il a reçu et décide. La facturation automatique est prévue en V3 (cahier, section 11.2).
 */

/** Premier mois offert (cahier, section 11.2). */
export const MOIS_ESSAI = 1;
export const MOIS_MAX = 12;
const BIENTOT = 7;

/** Dernier jour inclus d'une période de n mois : du 15 janvier, un mois va jusqu'au 14 février. */
export function finPeriode(debut: Date, mois: number): Date {
  const [annee, m, j] = [debut.getUTCFullYear(), debut.getUTCMonth() + mois, debut.getUTCDate()];
  const dernierDuMois = new Date(Date.UTC(annee, m + 1, 0));
  // Du 31 janvier, un mois va jusqu'au 28 février : le 31 février n'existe pas.
  return j > dernierDuMois.getUTCDate() ? dernierDuMois : new Date(Date.UTC(annee, m, j - 1));
}

type Periodes = { essaiJusquau: Date | null; payeJusquau: Date | null };

/** Dernier jour couvert par l'essai ou par un paiement ; null si rien n'a jamais été fixé. */
export function couvertJusquau({ essaiJusquau, payeJusquau }: Periodes): Date | null {
  if (!essaiJusquau || !payeJusquau) return essaiJusquau ?? payeJusquau;
  return essaiJusquau > payeJusquau ? essaiJusquau : payeJusquau;
}

export type EtatFacturation = { etat: "A_JOUR" | "BIENTOT" | "ESSAI" | "ESSAI_FINI" | "RETARD" | "A_FIXER"; /** Jours restants, ou jours de retard. */ jours: number };

export function etatFacturation(r: Periodes, jourJ: Date = aujourdhui()): EtatFacturation {
  const fin = couvertJusquau(r);
  if (!fin) return { etat: "A_FIXER", jours: 0 };
  if (fin < jourJ) return { etat: r.payeJusquau ? "RETARD" : "ESSAI_FINI", jours: ecartJours(fin, jourJ) };
  const jours = ecartJours(jourJ, fin);
  if (!r.payeJusquau || r.payeJusquau < jourJ) return { etat: "ESSAI", jours };
  return { etat: jours <= BIENTOT ? "BIENTOT" : "A_JOUR", jours };
}

/** Actif sans période en cours : à relancer. */
export const doitPayer = (r: Periodes & { statut: string }, jourJ?: Date) => r.statut === "ACTIF" && ["RETARD", "ESSAI_FINI"].includes(etatFacturation(r, jourJ).etat);

/** Un nouveau paiement continue après la période déjà couverte ; après une interruption, il repart d'aujourd'hui. */
export function debutPropose(r: Periodes, jourJ: Date = aujourdhui()): Date {
  const fin = couvertJusquau(r);
  return fin && fin >= jourJ ? ajouterJours(fin, 1) : jourJ;
}

/** Jour saisi, de `avant` jours passés à `apres` jours à venir. */
export const jourEntre = (avant: number, apres: number) =>
  z.string().transform((v, ctx) => {
    const date = lireJour(v);
    const auj = aujourdhui();
    if (date && date >= ajouterJours(auj, -avant) && date <= ajouterJours(auj, apres)) return date;
    ctx.addIssue({ code: "custom", message: "date" });
    return z.NEVER;
  });

/** Les erreurs sont traduites par champ : messages/fr.json › admin.erreurs. */
export const schemaPaiementSaas = z.object({
  mois: z.string().regex(/^\d{1,2}$/).transform(Number).pipe(z.number().min(1).max(MOIS_MAX)),
  /** FCFA entiers ; les espaces de « 35 000 » sont acceptés. */
  montant: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{1,8}$/))
    .transform(Number)
    .pipe(z.number().min(1)),
  moyen: z.enum(["ESPECES", "WAVE", "ORANGE_MONEY", "AUTRE"]),
  reference: z
    .string()
    .trim()
    .max(80)
    .default("")
    .transform((v) => v || null),
  /** Argent reçu : jamais dans le futur. */
  recuLe: jourEntre(365, 0),
  debut: jourEntre(365, 365),
});
export const schemaEssai = z.object({ essai: jourEntre(1, 180) });

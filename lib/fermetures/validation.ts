import type { Creneau } from "@prisma/client";
import { z } from "zod";
import { ajouterJours, ecartJours } from "@/lib/dates";

/** Une fermeture imprévue se déclare jusqu'à 7 jours après coup (cahier 5.6). */
export const JOURS_APRES_COUP = 7;
/** Garde-fou contre une faute de frappe dans l'année. */
export const DUREE_MAX = 90;

export const MOTIFS = ["FETE_RELIGIEUSE", "FETE_NATIONALE", "TRAVAUX", "COUPURE", "EVENEMENT_FAMILIAL", "AUTRE"] as const;
export const PORTEES = ["JOURNEE", "MIDI", "SOIR"] as const;
export type Portee = (typeof PORTEES)[number];

const CRENEAUX: Record<Portee, Creneau[]> = { JOURNEE: ["MIDI", "SOIR"], MIDI: ["MIDI"], SOIR: ["SOIR"] };

export function porteeDe(creneaux: Creneau[]): Portee {
  return creneaux.length === 2 ? "JOURNEE" : creneaux[0];
}

/** Lit « 2026-12-31 » en jour UTC ; null si la date n'existe pas (31 février). */
export function lireJour(texte: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte)) return null;
  const date = new Date(`${texte}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === texte ? date : null;
}

export const ecrireJour = (date: Date) => date.toISOString().slice(0, 10);

/** Champ date d'un formulaire ; `cle` : message si elle est vide ou impossible. */
export const dateSaisie = (cle: string) =>
  z.string({ error: cle }).transform((v, ctx) => {
    const date = lireJour(v);
    if (date) return date;
    ctx.addIssue({ code: "custom", message: cle });
    return z.NEVER;
  });

/**
 * Validation d'une fermeture. Les messages sont des clés de messages/fr.json › fermetures.erreurs.
 * `debutActuel` : début de la fermeture modifiée, qui a le droit d'être plus ancien que 7 jours.
 */
export function schemaFermeture(jourJ: Date, debutActuel?: Date) {
  return z
    .object({
      dateDebut: dateSaisie("dateDebut"),
      dateFin: dateSaisie("dateFin"),
      portee: z.enum(PORTEES, { error: "portee" }),
      motif: z.enum(MOTIFS, { error: "motif" }),
      precision: z
        .string()
        .trim()
        .max(80, { error: "precision" })
        .nullish()
        .transform((v) => v || null),
    })
    .superRefine((v, ctx) => {
      const refuser = (champ: "dateDebut" | "dateFin", cle: string) => ctx.addIssue({ code: "custom", path: [champ], message: cle });
      const inchange = debutActuel?.getTime() === v.dateDebut.getTime();
      if (!inchange && v.dateDebut < ajouterJours(jourJ, -JOURS_APRES_COUP)) refuser("dateDebut", "tropTard");
      else if (v.dateDebut > ajouterJours(jourJ, 400)) refuser("dateDebut", "tropLoin");
      if (v.dateFin < v.dateDebut) refuser("dateFin", "ordre");
      else if (ecartJours(v.dateDebut, v.dateFin) >= DUREE_MAX) refuser("dateFin", "tropLong");
    })
    .transform(({ portee, ...v }) => ({ ...v, creneaux: CRENEAUX[portee] }));
}

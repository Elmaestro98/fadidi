import { z } from "zod";
import { schemaVente } from "@/lib/abonnements/validation";
import { ajouterJours } from "@/lib/dates";
import { lireJour } from "@/lib/fermetures/validation";

/*
 * Reprise d'un abonnement commencé avant Fadidi, recopié du cahier. Les messages sont des clés de
 * messages/fr.json › reprise.erreurs.
 */
export const MOYENS_REPRISE = ["ESPECES", "WAVE", "ORANGE_MONEY", "AUTRE"] as const;
/** Un abonnement du cahier ne commence ni ne finit à plus d'un an d'ici : au-delà, c'est une faute de frappe. */
export const JOURS_MAX = 366;

const entier = (cle: string, min: number, max: number) =>
  z
    .string({ error: cle })
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{1,7}$/, { error: cle }).transform(Number).pipe(z.number().min(min, { error: cle }).max(max, { error: cle })));

const date = (cle: string) =>
  z.string({ error: cle }).transform((v, ctx) => {
    const lu = lireJour(v);
    if (lu) return lu;
    ctx.addIssue({ code: "custom", message: cle });
    return z.NEVER;
  });

export const schemaReprise = schemaVente.pick({ nom: true, telephone: true, formuleId: true, numeroConfirme: true }).extend({
  /** Absents pour une formule illimitée. */
  nombreRepas: entier("nombreRepas", 1, 1000).optional(),
  repasRestants: entier("repasRestants", 1, 1000).optional(),
  prixFcfa: entier("prixFcfa", 0, 5_000_000),
  montantPaye: entier("montantPaye", 0, 5_000_000),
  dateDebut: date("dateDebut"),
  dateFin: date("dateFin"),
  moyen: z.enum(MOYENS_REPRISE, { error: "moyen" }),
});
export type Reprise = z.output<typeof schemaReprise>;
type Conditions = Pick<Reprise, "nombreRepas" | "repasRestants" | "dateDebut" | "dateFin" | "prixFcfa" | "montantPaye">;
export type ChampReprise = keyof Reprise;

/** Ce que le schéma seul ne peut pas vérifier : les dates entre elles, et les repas selon la formule. */
export function verifierReprise({ nombreRepas, repasRestants, dateDebut, dateFin, prixFcfa, montantPaye }: Conditions, illimitee: boolean, aujourdhui: Date): ChampReprise[] {
  const erreurs: ChampReprise[] = [];
  if (dateDebut > aujourdhui || dateDebut < ajouterJours(aujourdhui, -JOURS_MAX)) erreurs.push("dateDebut");
  // Déjà fini : il n'y a rien à reprendre.
  if (dateFin < aujourdhui || dateFin > ajouterJours(aujourdhui, JOURS_MAX)) erreurs.push("dateFin");
  if (montantPaye > prixFcfa) erreurs.push("montantPaye");
  if (!illimitee) {
    if (nombreRepas === undefined) erreurs.push("nombreRepas");
    if (repasRestants === undefined || (nombreRepas !== undefined && repasRestants > nombreRepas)) erreurs.push("repasRestants");
  }
  return erreurs;
}

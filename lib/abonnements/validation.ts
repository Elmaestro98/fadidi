import { z } from "zod";
import { telephoneSenegal } from "@/lib/telephone";

/**
 * Validation d'une vente (F-42, règle absolue 8). Les messages sont des clés de traduction
 * (messages/fr.json › vente.erreurs). Le prix n'est jamais lu ici : il vient de la formule en base.
 */
export const schemaVente = z.object({
  nom: z.string({ error: "nom" }).trim().min(2, { error: "nom" }).max(80, { error: "nom" }),
  telephone: z.string({ error: "telephone" }).pipe(telephoneSenegal),
  formuleId: z.string({ error: "formuleId" }).min(1, { error: "formuleId" }).max(64, { error: "formuleId" }),
  moyen: z.enum(["ESPECES", "WAVE", "ORANGE_MONEY"], { error: "moyen" }),
  /** Référence Wave ou Orange Money, facultative. */
  reference: z
    .string()
    .trim()
    .max(80, { error: "reference" })
    .nullish()
    .transform((v) => v || null),
  /** FCFA reçus maintenant ; absent : tout est payé. Comparé au prix de la base avant d'être enregistré. */
  montantRecu: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{1,7}$/, { error: "montantRecu" }))
    .transform(Number)
    .optional(),
  /** Numéro que le gérant confirme quand il existe déjà sous un autre nom. */
  numeroConfirme: z.string().max(20).nullish(),
  /** Début d'un renouvellement ; ne compte que si le client a déjà un abonnement en cours. */
  debut: z.enum(["lendemain", "aujourdhui"], { error: "debut" }).default("lendemain"),
  /** Numéro pour lequel le gérant a vu ce choix : changer de client le redemande. */
  debutPour: z.string().max(20).nullish(),
});

export type VenteValidee = z.output<typeof schemaVente>;

/** Compare deux noms sans tenir compte des accents, de la casse ni des espaces en trop. */
export function memeNom(a: string, b: string): boolean {
  const simplifier = (s: string) =>
    s
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");
  return simplifier(a) === simplifier(b);
}

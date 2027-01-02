import { z } from "zod";
import { jourEntre } from "@/lib/admin/facturation";
import { OFFRES } from "@/lib/admin/offres";
import { telephoneSenegal } from "@/lib/telephone";

/** « Chez Fatou » donne « chez-fatou ». */
export function slugifier(nom: string) {
  return nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const nom = z.string().trim().min(2).max(80);

/** Les erreurs sont traduites par champ : messages/fr.json › admin.erreurs. */
export const schemaGerant = z.object({ nomGerant: nom, email: z.string().trim().toLowerCase().pipe(z.email().max(200)) });
export const schemaRestaurant = schemaGerant.extend({ nom: nom.refine((v) => slugifier(v).length > 0), offre: z.enum(OFFRES) });

/** Fenêtre « Modifier » : les horaires et les couleurs restent au gérant. */
export const schemaModifRestaurant = z.object({
  nom: schemaRestaurant.shape.nom,
  adresse: z
    .string()
    .trim()
    .max(160)
    .default("")
    .transform((v) => v || null),
});

/** Un champ laissé vide efface la valeur. */
const vide = z
  .string()
  .trim()
  .length(0)
  .transform(() => null);
export const schemaContact = z.object({ contactNom: z.union([vide, nom]), telephone: z.union([vide, telephoneSenegal]) });
export const schemaNote = z.object({ texte: z.string().trim().min(2).max(500), rappel: z.union([vide, jourEntre(0, 365)]) });

export const schemaOffre = z.enum(OFFRES);
export const schemaMotif = z.string().trim().min(3).max(200);

import { z } from "zod";
import { OFFRES } from "@/lib/admin/offres";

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

export const schemaOffre = z.enum(OFFRES);
export const schemaMotif = z.string().trim().min(3).max(200);

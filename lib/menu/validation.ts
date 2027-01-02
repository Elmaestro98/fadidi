import type { Creneau } from "@prisma/client";
import { z } from "zod";
import { ajouterJours, jour } from "@/lib/dates";
import { lireJour } from "@/lib/fermetures/validation";
import { CRENEAUX, type Horaires } from "@/lib/restaurant/profil";

/** Un menu se prépare jusqu'à 7 jours à l'avance. */
export const JOURS_AVANCE = 7;
/** Au-delà, le menu devient illisible sur un téléphone. */
export const PLATS_MAX = 20;

/** Plat saisi par le gérant. Les messages sont des clés de messages/fr.json › menu.erreurs. */
export const schemaPlat = z.object({
  nom: z.string({ error: "nom" }).trim().min(2, { error: "nom" }).max(60, { error: "nom" }),
  description: z
    .string()
    .trim()
    .max(120, { error: "description" })
    .nullish()
    .transform((v) => v || null),
});

/** Jour d'un menu, de aujourd'hui à 7 jours ; null en dehors ou si la date n'existe pas. */
export function lireJourMenu(texte: unknown, auj: Date): Date | null {
  const date = typeof texte === "string" ? lireJour(texte) : null;
  return date && date >= auj && date <= ajouterJours(auj, JOURS_AVANCE) ? date : null;
}

export const schemaMenu = z.object({
  creneau: z.enum(CRENEAUX),
  platIds: z
    .array(z.string().min(1).max(64))
    .max(PLATS_MAX, { error: "tropDePlats" })
    .transform((ids) => [...new Set(ids)]),
});

/** Le restaurant sert-il ce service ce jour-là, d'après ses horaires (F-47) ? Sans horaires enregistrés, oui. */
export function estServi(horaires: Horaires | null, creneau: Creneau, date: Date): boolean {
  if (horaires === null) return true;
  return horaires[creneau]?.jours.includes(jour(date).getUTCDay() || 7) ?? false;
}

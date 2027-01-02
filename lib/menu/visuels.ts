import "server-only";
import type { Creneau } from "@prisma/client";
import { z } from "zod";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { FORMATS, MODELES, type FormatAffiche } from "@/lib/menu/affiche";
import { CRENEAUX } from "@/lib/restaurant/profil";

/** Une image partagée reste disponible 30 jours (cahier 4.6). */
export const JOURS_GARDES = 30;

/** Ce que la page envoie avec l'image ; le jour est contrôlé à part. */
export const schemaVisuel = z.object({
  creneau: z.enum(CRENEAUX),
  format: z.enum(Object.keys(FORMATS) as [FormatAffiche, ...FormatAffiche[]]),
  modele: z.enum(MODELES),
  legende: z.string().trim().max(600),
});
type Visuel = z.output<typeof schemaVisuel> & { jour: Date; imageCle: string };

/**
 * Garde une image du menu. La même (service, format et modèle) remplace la précédente. Renvoie les fichiers
 * devenus inutiles : l'ancienne version et les images de plus de 30 jours.
 */
export async function enregistrerVisuel(restaurantId: string, creeParId: string, { jour, creneau, format, modele, legende, imageCle }: Visuel): Promise<string[]> {
  return db.$transaction(async (tx) => {
    const perime = { restaurantId, creeLe: { lt: ajouterJours(aujourdhui(), -JOURS_GARDES) } };
    const unique = { restaurantId, jour, creneau, format, modele };
    const inutiles = await tx.visuelMenu.findMany({ where: { OR: [perime, unique] }, select: { imageCle: true } });
    await tx.visuelMenu.deleteMany({ where: perime });
    const contenu = { legende, imageCle, creeParId, creeLe: new Date() };
    await tx.visuelMenu.upsert({ where: { restaurantId_jour_creneau_format_modele: unique }, create: { ...unique, ...contenu }, update: contenu });
    return inutiles.map((v) => v.imageCle);
  });
}

/** Images des 30 derniers jours, la plus récente d'abord. */
export async function lireVisuels(restaurantId: string): Promise<{ id: string; jour: Date; creneau: Creneau; format: FormatAffiche; legende: string; imageCle: string; creeLe: Date }[]> {
  const visuels = await db.visuelMenu.findMany({
    where: { restaurantId, creeLe: { gte: ajouterJours(aujourdhui(), -JOURS_GARDES) } },
    orderBy: { creeLe: "desc" },
    select: { id: true, jour: true, creneau: true, format: true, legende: true, imageCle: true, creeLe: true },
  });
  return visuels.map((v) => ({ ...v, format: v.format === "carre" ? "carre" : "statut" }));
}

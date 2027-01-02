"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { journaliser } from "@/lib/audit";
import { exigerEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { effacerPhoto, rangerPhoto } from "@/lib/photos/stockage";

export type EtatLogo = { ok: boolean; message: string } | null;

/** Remplace le logo du restaurant de la session, puis efface l'ancien fichier. */
async function changerLogo(nouveau: string | null): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const ancien = await db.$transaction(async (tx) => {
    const { logoUrl } = await tx.restaurant.findUniqueOrThrow({ where: { id: restaurant.id }, select: { logoUrl: true } });
    await tx.restaurant.update({ where: { id: restaurant.id }, data: { logoUrl: nouveau } });
    await journaliser({ restaurantId: restaurant.id, auteurId: utilisateur.id, action: "restaurant.logo_modifie", cible: `Restaurant:${restaurant.id}`, avant: { logo: logoUrl }, apres: { logo: nouveau } }, tx);
    return logoUrl;
  });
  if (ancien) await effacerPhoto("plats", ancien);
  revalidatePath("/", "layout");
}

/** Enregistre le logo choisi par le gérant (F-47). */
export async function envoyerLogo(donnees: FormData): Promise<EtatLogo> {
  await exigerEquipe("gerant");
  const t = await getTranslations("reglages.logo");
  const fichier = donnees.get("logo");
  let nouveau: string | null = null;
  try {
    nouveau = fichier instanceof File ? await rangerPhoto("plats", fichier) : null;
    if (!nouveau) return { ok: false, message: t("illisible") };
    await changerLogo(nouveau);
  } catch (erreur) {
    console.error("Logo non enregistré", erreur instanceof Error ? erreur.name : "inconnue");
    if (nouveau) await effacerPhoto("plats", nouveau);
    return { ok: false, message: t("echec") };
  }
  return { ok: true, message: t("enregistre") };
}

export async function retirerLogo(): Promise<EtatLogo> {
  await exigerEquipe("gerant");
  const t = await getTranslations("reglages.logo");
  await changerLogo(null);
  return { ok: true, message: t("retire") };
}

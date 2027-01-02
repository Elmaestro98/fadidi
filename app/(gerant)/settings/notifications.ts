"use server";

import { Role, TypeAlerte } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { envoyer } from "@/lib/notifications/envoi";
import { schemaPush } from "@/lib/notifications/regles";
import { ajouterTelephone, retirerTelephone } from "@/lib/notifications/telephones";
import { getRedis } from "@/lib/redis";

/** Cet appareil reçoit les notifications du gérant de la session. */
export async function activerAppareil(abonnement: unknown): Promise<void> {
  const { utilisateur } = await exigerEquipe("gerant");
  await ajouterTelephone(utilisateur.id, null, schemaPush.parse(abonnement));
}

export async function desactiverAppareil(endpoint: unknown): Promise<void> {
  const { utilisateur } = await exigerEquipe("gerant");
  await retirerTelephone(utilisateur.id, z.string().min(1).max(1000).parse(endpoint));
}

/** Essai envoyé aux appareils du gérant. Un toutes les 20 secondes au plus. */
export async function essayerAppareil(): Promise<boolean> {
  const { utilisateur } = await exigerEquipe("gerant");
  if ((await getRedis().set(`notification:essai:${utilisateur.id}`, 1, { nx: true, ex: 20 })) === null) return true;
  const t = await getTranslations("notifications.essai");
  return (await envoyer([{ utilisateurId: utilisateur.id, message: { titre: t("titre"), corps: t("corpsGerant"), page: "/dashboard", sujet: "essai" } }])) > 0;
}

/** Messages que ce gérant veut recevoir, pour le restaurant de sa session seulement. */
export async function choisirAlertes(alertes: unknown): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const choisies = [...new Set(z.array(z.enum(TypeAlerte)).max(10).parse(alertes))];
  await db.membre.updateMany({ where: { utilisateurId: utilisateur.id, restaurantId: restaurant.id, role: Role.GERANT }, data: { alertes: choisies } });
  revalidatePath("/settings");
}

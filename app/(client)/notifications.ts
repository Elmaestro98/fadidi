"use server";

import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerClient } from "@/lib/auth/espaces";
import { envoyer } from "@/lib/notifications/envoi";
import { schemaPush } from "@/lib/notifications/regles";
import { ajouterTelephone, retirerTelephone } from "@/lib/notifications/telephones";
import { retrouverAppareil } from "@/lib/qr/appareil";
import { getRedis } from "@/lib/redis";

/** Ce téléphone accepte les notifications du client de la session. */
export async function activerNotifications(abonnement: unknown): Promise<void> {
  const { utilisateur } = await exigerClient();
  const push = schemaPush.parse(abonnement);
  const appareil = await retrouverAppareil(utilisateur.id, (await headers()).get("user-agent") ?? "");
  await ajouterTelephone(utilisateur.id, appareil.id, push);
}

export async function desactiverNotifications(endpoint: unknown): Promise<void> {
  const { utilisateur } = await exigerClient();
  await retirerTelephone(utilisateur.id, z.string().min(1).max(1000).parse(endpoint));
}

/** Envoie une notification d'essai aux téléphones du client. Une toutes les 20 secondes au plus. */
export async function essayerNotifications(): Promise<boolean> {
  const { utilisateur } = await exigerClient();
  const libre = await getRedis().set(`notification:essai:${utilisateur.id}`, 1, { nx: true, ex: 20 });
  if (libre === null) return true;
  const t = await getTranslations("notifications.essai");
  return (await envoyer([{ utilisateurId: utilisateur.id, message: { titre: t("titre"), corps: t("corps"), page: "/home", sujet: "essai" } }])) > 0;
}

import "server-only";
import type { z } from "zod";
import { db } from "@/lib/db";
import type { schemaPush } from "@/lib/notifications/regles";

/** `appareilClientId` : seulement pour un client, dont le gérant peut bloquer le téléphone (F-55). Ce téléphone recevra les notifications de cette personne, et d'elle seule : un téléphone partagé change de propriétaire. */
export async function ajouterTelephone(utilisateurId: string, appareilClientId: string | null, { endpoint, keys }: z.output<typeof schemaPush>) {
  const donnees = { utilisateurId, appareilClientId, p256dh: keys.p256dh, auth: keys.auth, desactiveLe: null };
  await db.abonnementPush.upsert({ where: { endpoint }, create: { endpoint, ...donnees }, update: donnees });
}

export async function retirerTelephone(utilisateurId: string, endpoint: string) {
  await db.abonnementPush.updateMany({ where: { endpoint, utilisateurId, desactiveLe: null }, data: { desactiveLe: new Date() } });
}

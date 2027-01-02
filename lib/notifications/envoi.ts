import "server-only";
import type { Prisma } from "@prisma/client";
import webpush, { WebPushError } from "web-push";
import { z } from "zod";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import type { MessagePush } from "@/lib/notifications/regles";

/*
 * Envoi des notifications (web-push). Les clés sont vérifiées ici et non dans lib/env.ts : sans elles, seules
 * les notifications manquent. La clé privée ne quitte jamais le serveur.
 */
const reglages = z.object({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().regex(/^[\w-]{80,100}$/), VAPID_PRIVATE_KEY: z.string().regex(/^[\w-]{40,50}$/) });

function lireCles() {
  const { data } = reglages.safeParse(process.env);
  return data ? { publicKey: data.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey: data.VAPID_PRIVATE_KEY } : null;
}

/** Clé donnée au navigateur ; null tant que les notifications ne sont pas réglées. */
export const clePublique = () => lireCles()?.publicKey ?? null;

/** Téléphones encore joignables : ni refusés par le navigateur, ni bloqués par le gérant (F-55). */
export const PUSH_ACTIF = { desactiveLe: null, OR: [{ appareilClientId: null }, { appareilClient: { revoqueLe: null } }] } satisfies Prisma.AbonnementPushWhereInput;

const EN_MEME_TEMPS = 20;
const DELAI_MS = 10_000;
/** Un téléphone éteint reçoit le message s'il se rallume dans ce délai. */
const GARDER_S = 12 * 3600;

export type Envoi = { utilisateurId: string; message: MessagePush };

/** Envoie à tous les téléphones de ces personnes. Renvoie le nombre d'envois acceptés. Ne lance pas d'erreur pour un téléphone perdu. */
export async function envoyer(envois: Envoi[]): Promise<number> {
  const cles = lireCles();
  if (!cles || envois.length === 0) return 0;
  const telephones = await db.abonnementPush.findMany({
    where: { utilisateurId: { in: [...new Set(envois.map((e) => e.utilisateurId))] }, ...PUSH_ACTIF },
    select: { id: true, utilisateurId: true, endpoint: true, p256dh: true, auth: true },
  });
  const base = getEnv().APP_URL;
  const vapidDetails = { ...cles, subject: base.startsWith("https://") ? base : "mailto:contact@example.com" };
  const taches = envois.flatMap(({ utilisateurId, message }) => telephones.filter((p) => p.utilisateurId === utilisateurId).map((p) => ({ p, message })));

  const perdus = new Set<string>();
  let acceptes = 0;
  let echecs = 0;
  for (let i = 0; i < taches.length; i += EN_MEME_TEMPS) {
    await Promise.all(
      taches.slice(i, i + EN_MEME_TEMPS).map(async ({ p, message }) => {
        try {
          await webpush.sendNotification({ endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } }, JSON.stringify(message), { vapidDetails, TTL: GARDER_S, timeout: DELAI_MS });
          acceptes++;
        } catch (erreur) {
          // 404 et 410 : la personne a retiré l'autorisation ou changé de téléphone.
          if (erreur instanceof WebPushError && (erreur.statusCode === 404 || erreur.statusCode === 410)) perdus.add(p.id);
          else echecs++;
        }
      }),
    );
  }
  if (perdus.size > 0) await db.abonnementPush.updateMany({ where: { id: { in: [...perdus] } }, data: { desactiveLe: new Date() } });
  // Jamais l'adresse du téléphone dans les journaux.
  if (echecs > 0) console.error("Notifications non envoyées", echecs);
  return acceptes;
}

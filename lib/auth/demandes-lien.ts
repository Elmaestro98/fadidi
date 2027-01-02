import "server-only";
import { createHmac } from "node:crypto";
import { Role } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { peutRecevoirQrClient, restaurantDuCompte } from "@/lib/auth/jetons";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { envoyer, PUSH_ACTIF } from "@/lib/notifications/envoi";
import { getRedis } from "@/lib/redis";
import { signalerChangement } from "@/lib/stats/direct";

/*
 * « Recevoir mon lien » (F-13). Le client donne son numéro, son restaurant est prévenu, et le gérant lui envoie
 * le lien avec son propre WhatsApp : pas besoin de l'API payante de Meta. Une demande n'ouvre rien par
 * elle-même : le lien ne part qu'au numéro déjà enregistré.
 */
const DUREE_S = 24 * 3600;
const MAX_CLIENT = 3;
/** Large : au Sénégal, beaucoup de téléphones partagent la même adresse. */
const MAX_ADRESSE = 30;
const cleDemandes = (restaurantId: string) => `lien:demandes:${restaurantId}`;

/** Vrai tant que ce compteur n'a pas dépassé son maximum dans l'heure. */
async function permis(cle: string, max: number): Promise<boolean> {
  const [n] = await getRedis().multi().incr(cle).expire(cle, 3600, "NX").exec<[number, number]>();
  return n <= max;
}

/** Note la demande et prévient les gérants. Ne dit jamais à l'appelant si le numéro existe. */
export async function demanderLien(telephone: string, ip: string): Promise<void> {
  const adresse = createHmac("sha256", getEnv().QR_SIGNING_SECRET).update(`lien:${ip}`).digest("base64url");
  if (!(await permis(`lien:debit:${adresse}`, MAX_ADRESSE))) return;

  const client = await db.utilisateur.findFirst({ where: { OR: [{ telephone }, { telephone2: telephone }] }, select: { id: true, nom: true } });
  if (!client || !(await peutRecevoirQrClient(client.id))) return;
  // Seul le restaurant qui a ouvert le compte peut le reconnecter.
  const restaurantId = await restaurantDuCompte(client.id);
  if (!restaurantId || !(await permis(`lien:client:${client.id}`, MAX_CLIENT))) return;

  const restaurant = await db.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { clerkOrgId: true } });
  await getRedis().multi().hset(cleDemandes(restaurantId), { [client.id]: Date.now() }).expire(cleDemandes(restaurantId), DUREE_S).exec();
  signalerChangement(restaurant.clerkOrgId);

  const gerants = await db.membre.findMany({
    where: { restaurantId, role: Role.GERANT, actif: true, utilisateur: { abonnementsPush: { some: PUSH_ACTIF } } },
    select: { utilisateurId: true },
  });
  const t = await getTranslations("notifications.lien");
  const message = { titre: t("titre"), corps: t("corps", { nom: client.nom }), page: `/subscribers/${client.id}`, sujet: `lien:${client.id}` };
  await envoyer(gerants.map((g) => ({ utilisateurId: g.utilisateurId, message })));
}

/** Clients de ce restaurant qui attendent un lien, du plus ancien au plus récent. Vide si Redis ne répond pas. */
export async function lireDemandesLien(restaurantId: string) {
  try {
    const demandes = (await getRedis().hgetall<Record<string, number>>(cleDemandes(restaurantId))) ?? {};
    const recentes = new Map(Object.entries(demandes).filter(([, quand]) => quand > Date.now() - DUREE_S * 1000));
    if (recentes.size === 0) return [];
    const clients = await db.utilisateur.findMany({
      where: { id: { in: [...recentes.keys()] }, membres: { some: { restaurantId, role: Role.CLIENT, actif: true } } },
      select: { id: true, nom: true, telephone: true, telephone2: true },
    });
    return clients.map((c) => ({ ...c, quand: new Date(recentes.get(c.id) ?? 0) })).sort((a, b) => a.quand.getTime() - b.quand.getTime());
  } catch {
    console.error("Demandes de lien non lues");
    return [];
  }
}

/** Un lien ou un QR vient d'être préparé : la demande n'attend plus. */
export async function oublierDemandeLien(restaurantId: string, clientId: string): Promise<void> {
  await getRedis()
    .hdel(cleDemandes(restaurantId), clientId)
    .catch(() => console.error("Demande de lien non retirée"));
}

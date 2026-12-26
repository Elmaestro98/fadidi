import "server-only";
import { after } from "next/server";
import { getRedis } from "@/lib/redis";

const DUREE_S = 7 * 24 * 3600;
const cle = (clerkOrgId: string) => `tableau:${clerkOrgId}`;

/**
 * À appeler après tout ce qui change les chiffres (repas, annulation, vente, correction, fermeture) : le
 * tableau de bord ouvert se met à jour dans les secondes qui suivent. Part après la réponse, sans la ralentir ;
 * un échec ne change rien à l'action elle-même.
 */
export function signalerChangement(clerkOrgId: string) {
  after(async () => {
    try {
      await getRedis().multi().incr(cle(clerkOrgId)).expire(cle(clerkOrgId), DUREE_S).exec();
    } catch {
      console.error("Tableau de bord non prévenu d'un changement");
    }
  });
}

/** Numéro qui augmente à chaque changement ; 0 si rien n'a encore bougé, null si Redis ne répond pas. */
export async function lireVersion(clerkOrgId: string): Promise<number | null> {
  try {
    return (await getRedis().get<number>(cle(clerkOrgId))) ?? 0;
  } catch {
    return null;
  }
}

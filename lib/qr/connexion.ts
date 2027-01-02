import "server-only";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { CanalConnexion } from "@prisma/client";
import { oublierDemandeLien } from "@/lib/auth/demandes-lien";
import { compteOuvertAilleurs, creerJetonConnexion, type JetonCree } from "@/lib/auth/jetons";
import { getClerk } from "@/lib/clerk";
import { db } from "@/lib/db";
import { dessinerQr, type ImageQr } from "@/lib/qr/image";

export type ResultatQr = { ok: true; jetonId: string; image: ImageQr; dureeSecondes: number } | { ok: false; raison: "equipe" | "ailleurs" | "sansCompte" | "erreur" };

/** Clerk ne connaît pas cette personne : client de démonstration (prisma/seed.ts) ou compte supprimé chez Clerk. Réessayer n'y change rien. */
async function sansCompteClerk(utilisateurId: string): Promise<boolean> {
  try {
    const { clerkUserId } = await db.utilisateur.findUniqueOrThrow({ where: { id: utilisateurId }, select: { clerkUserId: true } });
    await getClerk().users.getUser(clerkUserId);
    return false;
  } catch (erreur) {
    return isClerkAPIResponseError(erreur) && erreur.status === 404;
  }
}

type Echec = { ok: false; raison: Extract<ResultatQr, { ok: false }>["raison"] };

/**
 * Jeton de connexion remis par un gérant. L'appelant a déjà vérifié le rôle de cette personne ; ici, on refuse en
 * plus un compte ouvert par un autre restaurant, pour les clients comme pour l'équipe.
 */
async function remettreJeton(utilisateurId: string, restaurantId: string, creeParId: string, canal: CanalConnexion): Promise<{ ok: true; jeton: JetonCree } | Echec> {
  try {
    if (await compteOuvertAilleurs(utilisateurId, restaurantId)) return { ok: false, raison: "ailleurs" };
    const jeton = await creerJetonConnexion({ utilisateurId, restaurantId, canal, creeParId });
    await oublierDemandeLien(restaurantId, utilisateurId);
    return { ok: true, jeton };
  } catch (erreur) {
    // Jamais le jeton ni le lien dans les journaux.
    console.error("Jeton de connexion impossible", erreur instanceof Error ? erreur.name : "inconnue");
    const absent = isClerkAPIResponseError(erreur) && (await sansCompteClerk(utilisateurId));
    return { ok: false, raison: absent ? "sansCompte" : "erreur" };
  }
}

/** QR de connexion au comptoir (F-54, F-46). */
export async function remettreQr(utilisateurId: string, restaurantId: string, creeParId: string): Promise<ResultatQr> {
  const r = await remettreJeton(utilisateurId, restaurantId, creeParId, CanalConnexion.QR_COMPTOIR);
  return r.ok ? { ok: true, jetonId: r.jeton.id, image: dessinerQr(r.jeton.url), dureeSecondes: r.jeton.dureeSecondes } : r;
}

/** Lien de connexion à envoyer par WhatsApp (F-13). Il annule un QR encore affiché pour la même personne. */
export async function remettreLien(utilisateurId: string, restaurantId: string, creeParId: string): Promise<{ ok: true; url: string } | Echec> {
  const r = await remettreJeton(utilisateurId, restaurantId, creeParId, CanalConnexion.WHATSAPP);
  return r.ok ? { ok: true, url: r.jeton.url } : r;
}

import "server-only";
import { CanalConnexion } from "@prisma/client";
import { compteOuvertAilleurs, creerJetonConnexion } from "@/lib/auth/jetons";
import { dessinerQr, type ImageQr } from "@/lib/qr/image";

export type ResultatQr = { ok: true; jetonId: string; image: ImageQr; dureeSecondes: number } | { ok: false; raison: "equipe" | "ailleurs" | "erreur" };

/**
 * QR de connexion au comptoir. L'appelant a déjà vérifié le rôle de cette personne ; ici, on refuse en plus
 * un compte ouvert par un autre restaurant, pour les clients comme pour l'équipe.
 */
export async function remettreQr(utilisateurId: string, restaurantId: string, creeParId: string): Promise<ResultatQr> {
  try {
    if (await compteOuvertAilleurs(utilisateurId, restaurantId)) return { ok: false, raison: "ailleurs" };
    const jeton = await creerJetonConnexion({ utilisateurId, restaurantId, canal: CanalConnexion.QR_COMPTOIR, creeParId });
    return { ok: true, jetonId: jeton.id, image: dessinerQr(jeton.url), dureeSecondes: jeton.dureeSecondes };
  } catch (erreur) {
    // Jamais le jeton ni le lien dans les journaux.
    console.error("QR de connexion impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { ok: false, raison: "erreur" };
  }
}

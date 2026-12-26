import "server-only";
import { CanalConnexion } from "@prisma/client";
import { creerJetonConnexion } from "@/lib/auth/jetons";
import { dessinerQr, type ImageQr } from "@/lib/qr/image";

export type ResultatQr = { ok: true; jetonId: string; image: ImageQr; dureeSecondes: number } | { ok: false; raison: "equipe" | "erreur" };

/** QR de connexion au comptoir. L'appelant a déjà vérifié que cette personne peut le recevoir. */
export async function remettreQr(utilisateurId: string, restaurantId: string, creeParId: string): Promise<ResultatQr> {
  try {
    const jeton = await creerJetonConnexion({ utilisateurId, restaurantId, canal: CanalConnexion.QR_COMPTOIR, creeParId });
    return { ok: true, jetonId: jeton.id, image: dessinerQr(jeton.url), dureeSecondes: jeton.dureeSecondes };
  } catch (erreur) {
    // Jamais le jeton ni le lien dans les journaux.
    console.error("QR de connexion impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { ok: false, raison: "erreur" };
  }
}

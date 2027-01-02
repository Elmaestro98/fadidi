import "server-only";
import { Role } from "@prisma/client";
import { enCours } from "@/lib/abonnements/liste";
import { journaliser } from "@/lib/audit";
import { db } from "@/lib/db";
import { verrouillerDates } from "@/lib/fermetures/verrou";

/*
 * Retirer un client de la liste d'un restaurant, ou l'y remettre. Rien n'est supprimé (règle absolue 5) : seul
 * Membre.actif change, et ses abonnements, repas et paiements restent. Ses autres restaurants ne voient rien.
 */
type Demande = { restaurantId: string; auteurId: string; clientId: string };

/** « enCours » : le client a payé un abonnement qui n'est pas fini, il doit pouvoir venir manger. */
export async function retirerClient({ restaurantId, auteurId, clientId }: Demande): Promise<"ok" | "enCours" | "introuvable"> {
  return db.$transaction(async (tx) => {
    // Même verrou qu'une vente : elle est soit déjà visible ici, soit enregistrée après.
    await verrouillerDates(tx, restaurantId);
    if ((await tx.abonnement.count({ where: { ...enCours(restaurantId), clientId } })) > 0) return "enCours";
    const { count } = await tx.membre.updateMany({ where: { utilisateurId: clientId, restaurantId, role: Role.CLIENT, actif: true }, data: { actif: false } });
    if (count === 0) return "introuvable";
    await journaliser({ restaurantId, auteurId, action: "client.retire", cible: `Utilisateur:${clientId}` }, tx);
    return "ok";
  });
}

export async function remettreClient({ restaurantId, auteurId, clientId }: Demande): Promise<"ok" | "introuvable"> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.membre.updateMany({ where: { utilisateurId: clientId, restaurantId, role: Role.CLIENT, actif: false }, data: { actif: true } });
    if (count === 0) return "introuvable";
    await journaliser({ restaurantId, auteurId, action: "client.remis", cible: `Utilisateur:${clientId}` }, tx);
    return "ok";
  });
}

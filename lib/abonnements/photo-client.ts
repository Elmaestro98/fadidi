import "server-only";
import { Role } from "@prisma/client";
import { journaliser } from "@/lib/audit";
import { db } from "@/lib/db";

/*
 * Photo d'un client, prise au comptoir pour que le serveur vérifie la personne au scan (cahier 4.2 et 5.5).
 * Elle est rangée sur Membre : chaque restaurant a la sienne et ne voit jamais celle d'un autre.
 */
type Demande = { restaurantId: string; auteurId: string; clientId: string };

/** Change la photo du client de CE restaurant (null : la retire). Renvoie l'ancienne, à effacer ; « introuvable » si ce n'est pas son client. */
export async function changerPhotoClient({ restaurantId, auteurId, clientId }: Demande, photoCle: string | null): Promise<{ ancienne: string | null } | "introuvable"> {
  return db.$transaction(async (tx) => {
    const membre = await tx.membre.findFirst({ where: { utilisateurId: clientId, restaurantId, role: Role.CLIENT, actif: true }, select: { id: true, photoCle: true } });
    if (!membre) return "introuvable";
    await tx.membre.update({ where: { id: membre.id }, data: { photoCle } });
    // Jamais le nom du fichier au journal : seulement qui a changé la photo de qui.
    await journaliser({ restaurantId, auteurId, action: photoCle ? "client.photo_changee" : "client.photo_retiree", cible: `Utilisateur:${clientId}` }, tx);
    return { ancienne: membre.photoCle };
  });
}

export async function lirePhotoClient(restaurantId: string, clientId: string): Promise<string | null> {
  const membre = await db.membre.findFirst({ where: { utilisateurId: clientId, restaurantId, role: Role.CLIENT }, select: { photoCle: true } });
  return membre?.photoCle ?? null;
}

/** Photos de plusieurs clients de CE restaurant, pour une liste : identifiant du client → nom de la photo. */
export async function lirePhotosClients(restaurantId: string, clientIds: string[]): Promise<Map<string, string | null>> {
  const membres = await db.membre.findMany({ where: { restaurantId, role: Role.CLIENT, utilisateurId: { in: clientIds } }, select: { utilisateurId: true, photoCle: true } });
  return new Map(membres.map((m) => [m.utilisateurId, m.photoCle]));
}

/** Qui demande : l'équipe d'un restaurant (`restaurantId`) ou une personne connectée (`utilisateurId`). */
export async function peutVoirPhoto(photoCle: string, qui: { restaurantId: string } | { utilisateurId: string }): Promise<boolean> {
  return (await db.membre.count({ where: { photoCle, role: Role.CLIENT, ...qui } })) > 0;
}

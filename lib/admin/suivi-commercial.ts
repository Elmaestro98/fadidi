import "server-only";
import { journaliser } from "@/lib/audit";
import { db } from "@/lib/db";

/*
 * Contact et notes privées du super-admin sur un restaurant. L'appelant doit d'abord passer par
 * exigerSuperAdmin() ; aucun écran du restaurant ne lit ces données.
 */

export async function changerContact(restaurantId: string, { contactNom, telephone }: { contactNom: string | null; telephone: string | null }, auteurId: string) {
  await db.$transaction(async (tx) => {
    const avant = await tx.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { contactNom: true, contactTelephone: true } });
    if (avant.contactNom === contactNom && avant.contactTelephone === telephone) return;
    await tx.restaurant.update({ where: { id: restaurantId }, data: { contactNom, contactTelephone: telephone } });
    // La clé « telephone » est masquée à l'affichage du journal (lib/admin/changements.ts).
    await journaliser(
      { restaurantId, auteurId, action: "restaurant.contact_change", cible: `Restaurant:${restaurantId}`, avant: { contactNom: avant.contactNom, telephone: avant.contactTelephone }, apres: { contactNom, telephone } },
      tx,
    );
  });
}

export async function ajouterNote(restaurantId: string, { texte, rappel }: { texte: string; rappel: Date | null }, auteurId: string) {
  await db.noteRestaurant.create({ data: { restaurantId, texte, rappelLe: rappel, auteurId } });
}

/** Range une note dans « Notes réglées », ou l'en ressort. Elle n'est jamais effacée. */
export async function reglerNote(restaurantId: string, noteId: string, reglee: boolean) {
  await db.noteRestaurant.updateMany({ where: { id: noteId, restaurantId }, data: { regleeLe: reglee ? new Date() : null } });
}

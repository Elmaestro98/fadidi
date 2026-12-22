import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

type EntreeJournal = {
  /** Vide pour une action globale (super-admin). */
  restaurantId: string | null;
  /** Vide pour une action du système ou d'un script d'administration. */
  auteurId: string | null;
  /** Verbe court, ex. « role.attribue », « jeton.cree ». */
  action: string;
  /** Ce qui est touché, ex. « Membre:clx… ». */
  cible: string;
  avant?: Prisma.InputJsonValue;
  apres?: Prisma.InputJsonValue;
};

/**
 * Écrit une ligne dans le journal d'audit. Le journal n'est jamais modifié ni supprimé.
 * Accepte un client de transaction pour journaliser dans la même opération que l'action.
 */
export async function journaliser(entree: EntreeJournal, client: Prisma.TransactionClient = db) {
  await client.journalAudit.create({ data: entree });
}

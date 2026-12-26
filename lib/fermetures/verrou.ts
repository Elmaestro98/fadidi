import "server-only";
import type { Prisma } from "@prisma/client";

/**
 * Fait passer une par une, pour un même restaurant, les opérations qui dépendent des fermetures (ventes et
 * fermetures). Sans lui, une vente faite au même instant qu'une fermeture raterait sa prolongation.
 * Le verrou se libère tout seul à la fin de la transaction.
 */
export async function verrouillerDates(tx: Prisma.TransactionClient, restaurantId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dates:${restaurantId}`}))`;
}

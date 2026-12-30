import "server-only";
import type { Prisma } from "@prisma/client";
import { ABONNES_MAX } from "@/lib/admin/offres";
import { enCours } from "@/lib/abonnements/liste";
import { db } from "@/lib/db";

/**
 * L'offre du restaurant permet-elle de vendre à ce client (F-61) ? Un client qui a déjà un abonnement en
 * cours peut toujours renouveler : il compte déjà. `clientId` null : client pas encore enregistré.
 */
export async function offrePermetVente(restaurantId: string, clientId: string | null, client: Prisma.TransactionClient = db): Promise<boolean> {
  const { offre } = await client.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { offre: true } });
  const max = ABONNES_MAX[offre];
  if (max === null) return true;
  const actif = { abonnements: { some: enCours(restaurantId) } };
  if (clientId && (await client.utilisateur.count({ where: { id: clientId, ...actif } })) > 0) return true;
  return (await client.utilisateur.count({ where: actif })) < max;
}

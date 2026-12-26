import "server-only";
import { getRedis } from "@/lib/redis";

/** Dernier repas validé, déposé pour le téléphone du client (F-04). */
export type Confirmation = { repasId: string; restaurant: string; /** Null : illimité. */ restants: number | null };

const DUREE_S = 120;
const cle = (clerkUserId: string) => `confirmation:${clerkUserId}`;

export async function deposerConfirmation(clerkUserId: string, confirmation: Confirmation) {
  await getRedis().set(cle(clerkUserId), confirmation, { ex: DUREE_S });
}

export async function lireConfirmation(clerkUserId: string) {
  return getRedis().get<Confirmation>(cle(clerkUserId));
}

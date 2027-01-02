import "server-only";
import { journaliser } from "@/lib/audit";
import { db } from "@/lib/db";
import { prevenirRythme } from "@/lib/notifications/gerants";

const PERIODE_MS = 5 * 60_000;
const MAX_REPAS = 20;
export const ACTION_RYTHME = "scan.rythme_anormal";

/** Plus de 20 repas en 5 minutes par un même serveur : une alerte au journal et au gérant, une seule par période (cahier 5.5). */
export async function surveillerRythme(restaurantId: string, serveurId: string) {
  const depuis = new Date(Date.now() - PERIODE_MS);
  const repas = await db.repas.count({ where: { restaurantId, serveurId, dateHeure: { gte: depuis } } });
  if (repas <= MAX_REPAS) return;
  const deja = await db.journalAudit.count({ where: { restaurantId, action: ACTION_RYTHME, cible: `Utilisateur:${serveurId}`, createdAt: { gte: depuis } } });
  if (deja > 0) return;
  await journaliser({ restaurantId, auteurId: null, action: ACTION_RYTHME, cible: `Utilisateur:${serveurId}`, apres: { repas, minutes: 5 } });
  await prevenirRythme(restaurantId, serveurId, repas);
}

import "server-only";
import type { Prisma } from "@prisma/client";
import type { Changement } from "@/lib/fermetures/recalcul";
import { ecrireJour } from "@/lib/fermetures/validation";

/** Écrit les nouvelles dates en une seule requête, et une ligne Prolongation par abonnement prolongé ou réduit. */
export async function ecrireChangements(tx: Prisma.TransactionClient, restaurantId: string, cause: { fermetureId: string } | { pauseId: string }, changements: Changement[]) {
  if (changements.length === 0) return;
  const ids = changements.map((c) => c.id);
  const debuts = changements.map((c) => ecrireJour(c.nouveauDebut));
  const fins = changements.map((c) => ecrireJour(c.nouvelleFin));
  await tx.$executeRaw`
    UPDATE "Abonnement" AS a
    SET "dateDebut" = v.debut::date, "dateFin" = v.fin::date, "updatedAt" = now()
    FROM unnest(${ids}::text[], ${debuts}::text[], ${fins}::text[]) AS v(id, debut, fin)
    WHERE a.id = v.id AND a."restaurantId" = ${restaurantId}`;
  await tx.prolongation.createMany({
    data: changements
      .filter((c) => c.jours !== 0)
      .map((c) => ({ ...cause, restaurantId, abonnementId: c.id, joursAjoutes: c.jours, ancienneFin: c.ancienneFin, nouvelleFin: c.nouvelleFin })),
  });
}

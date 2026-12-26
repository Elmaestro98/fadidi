import "server-only";
import { Prisma, StatutAbonnement } from "@prisma/client";
import { journaliser } from "@/lib/audit";
import { db } from "@/lib/db";
import { DELAI_ANNULATION_MS } from "@/lib/scan/motifs";

type Demande = { restaurantId: string; serveurId: string; repasId: string; motif: string };

/**
 * Annule un repas validé par erreur (F-24) : par le serveur qui l'a validé, dans les 5 minutes. Le repas
 * garde sa ligne ; une correction liée le rend au client (règle absolue 5).
 */
export async function annulerRepas({ restaurantId, serveurId, repasId, motif }: Demande): Promise<"ok" | "tropTard" | "impossible"> {
  const repas = await db.repas.findFirst({
    where: { id: repasId, restaurantId, serveurId },
    select: { dateHeure: true, abonnementId: true, abonnement: { select: { repasRestants: true } }, corrections: { select: { id: true }, take: 1 } },
  });
  if (!repas) return "impossible";
  if (repas.corrections.length > 0) return "ok";
  if (Date.now() - repas.dateHeure.getTime() > DELAI_ANNULATION_MS) return "tropTard";
  const compte = repas.abonnement.repasRestants !== null;

  try {
    return await db.$transaction(async (tx) => {
      const rendu = await tx.abonnement.updateMany({
        where: { id: repas.abonnementId, restaurantId, statut: { in: [StatutAbonnement.ACTIF, StatutAbonnement.EPUISE] } },
        // Un abonnement épuisé par ce repas redevient actif.
        data: compte ? { repasRestants: { increment: 1 }, statut: StatutAbonnement.ACTIF } : { updatedAt: new Date() },
      });
      if (rendu.count === 0) return "impossible" as const;
      // Identifiant tiré du repas : la base refuse une deuxième annulation, et toute la transaction avec.
      await tx.correction.create({ data: { id: `annulation_${repasId}`, restaurantId, abonnementId: repas.abonnementId, auteurId: serveurId, variation: 1, motif, repasId } });
      await journaliser({ restaurantId, auteurId: serveurId, action: "repas.annule", cible: `Repas:${repasId}`, apres: { motif, abonnementId: repas.abonnementId } }, tx);
      return "ok" as const;
    });
  } catch (erreur) {
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002") return "ok";
    throw erreur;
  }
}

import "server-only";
import { Prisma, StatutAbonnement, TypeFormule } from "@prisma/client";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { aujourdhui } from "@/lib/dates";

type DemandeCorrection = {
  /** Clé créée à l'affichage du formulaire : un double envoi ne corrige qu'une fois. */
  cle: string;
  restaurantId: string;
  auteurId: string;
  abonnementId: string;
  variation: number;
  motif: string;
};

/**
 * Corrige un compteur de repas (F-45) : ligne Correction, compteur et journal dans une seule transaction.
 * Renvoie les repas restants, ou null si la correction est impossible (compteur insuffisant, abonnement
 * expiré, annulé, illimité ou d'un autre restaurant).
 */
export async function corrigerCompteur(d: DemandeCorrection): Promise<number | null> {
  const { cle, restaurantId, auteurId, abonnementId, variation, motif } = d;
  try {
    return await db.$transaction(async (tx) => {
      // Tout est dans la condition : aucune lecture puis écriture séparées (même principe que la règle absolue 3).
      const modifie = await tx.abonnement.updateMany({
        where: {
          id: abonnementId,
          restaurantId,
          type: TypeFormule.NOMBRE_REPAS,
          statut: { in: [StatutAbonnement.ACTIF, StatutAbonnement.EPUISE] },
          dateFin: { gte: aujourdhui() },
          repasRestants: { gte: Math.max(0, -variation) },
        },
        data: { repasRestants: { increment: variation } },
      });
      if (modifie.count === 0) return null;

      // La ligne est verrouillée par la mise à jour : cette lecture est sûre.
      const apres = await tx.abonnement.findUniqueOrThrow({ where: { id: abonnementId }, select: { repasRestants: true, statut: true } });
      const restants = apres.repasRestants ?? 0;
      const statut = restants === 0 ? StatutAbonnement.EPUISE : StatutAbonnement.ACTIF;
      if (statut !== apres.statut) await tx.abonnement.update({ where: { id: abonnementId }, data: { statut } });

      await tx.correction.create({ data: { id: cle, restaurantId, abonnementId, auteurId, variation, motif } });
      await journaliser(
        {
          restaurantId,
          auteurId,
          action: "compteur.corrige",
          cible: `Abonnement:${abonnementId}`,
          avant: { repasRestants: restants - variation, statut: apres.statut },
          apres: { repasRestants: restants, statut, variation, motif },
        },
        tx,
      );
      return restants;
    });
  } catch (erreur) {
    // Même clé déjà utilisée : toute la transaction est annulée, le compteur n'a bougé qu'une fois.
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002") {
      const faite = await db.correction.findFirst({ where: { id: cle, restaurantId, abonnementId }, select: { abonnement: { select: { repasRestants: true } } } });
      if (faite) return faite.abonnement.repasRestants;
    }
    throw erreur;
  }
}

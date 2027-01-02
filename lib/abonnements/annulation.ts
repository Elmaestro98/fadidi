import "server-only";
import { NaturePaiement, StatutAbonnement, type MoyenPaiement } from "@prisma/client";
import { resteRemboursable } from "@/lib/abonnements/annulation-validation";
import { enCours } from "@/lib/abonnements/liste";
import { journaliser } from "@/lib/audit";
import { aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { verrouillerDates } from "@/lib/fermetures/verrou";

type Demande = { restaurantId: string; auteurId: string; abonnementId: string; motif: string; montant: number; moyen: MoyenPaiement };

/**
 * Annule un abonnement en cours ou à venir, avec motif et éventuel remboursement (cahier 5.2). Rien n'est
 * supprimé (règle absolue 5) : l'abonnement change de statut, le remboursement est une nouvelle ligne Paiement.
 * Fadidi n'envoie pas d'argent : il note ce que le gérant a rendu. « trop » : plus que ce que le client a payé.
 */
export async function annulerAbonnement({ restaurantId, auteurId, abonnementId, motif, montant, moyen }: Demande): Promise<"ok" | "trop" | "impossible"> {
  return db.$transaction(async (tx) => {
    // Même verrou qu'une vente et qu'une fermeture : les annulations passent une par une.
    await verrouillerDates(tx, restaurantId);
    const paiements = await tx.paiement.findMany({ where: { restaurantId, abonnementId }, select: { nature: true, montantFcfa: true } });
    if (montant > resteRemboursable(paiements)) return "trop";

    const [annule] = await tx.abonnement.updateManyAndReturn({
      where: { id: abonnementId, ...enCours(restaurantId) },
      data: { statut: StatutAbonnement.ANNULE, annuleLe: new Date(), annuleParId: auteurId, motifAnnulation: motif },
      select: { clientId: true, repasRestants: true },
    });
    // Déjà annulé, terminé, ou d'un autre restaurant.
    if (!annule) return "impossible";

    if (montant > 0) {
      await tx.paiement.create({ data: { restaurantId, abonnementId, montantFcfa: montant, nature: NaturePaiement.REMBOURSEMENT, moyen, encaisseParId: auteurId } });
    }
    // Plus aucun abonnement : ses plats choisis d'avance ne doivent plus compter dans les repas à préparer.
    if ((await tx.abonnement.count({ where: { ...enCours(restaurantId), clientId: annule.clientId } })) === 0) {
      await tx.choixPlat.deleteMany({ where: { restaurantId, clientId: annule.clientId, menu: { jour: { gte: aujourdhui() } } } });
    }
    await journaliser(
      {
        restaurantId,
        auteurId,
        action: "abonnement.annule",
        cible: `Abonnement:${abonnementId}`,
        avant: { statut: StatutAbonnement.ACTIF, repasRestants: annule.repasRestants },
        apres: { statut: StatutAbonnement.ANNULE, motif, rembourseFcfa: montant, ...(montant > 0 ? { moyen } : {}) },
      },
      tx,
    );
    return "ok";
  });
}

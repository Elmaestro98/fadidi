import "server-only";
import type { MoyenPaiement } from "@prisma/client";
import { finPeriode } from "@/lib/admin/facturation";
import { ecrireJour } from "@/lib/fermetures/validation";
import { verrouillerDates } from "@/lib/fermetures/verrou";
import { journaliser } from "@/lib/audit";
import { db } from "@/lib/db";

/*
 * Écriture du carnet des paiements à Fadidi. L'appelant doit d'abord passer par exigerSuperAdmin().
 * Rien n'est supprimé (règle absolue 5) : un paiement saisi par erreur est annulé, avec un motif.
 */
type Saisie = { mois: number; montant: number; moyen: MoyenPaiement; reference: string | null; recuLe: Date; debut: Date };

/** « chevauche » : ces jours sont déjà payés. Arrête aussi un double envoi du formulaire. */
export async function enregistrerPaiementSaas(restaurantId: string, { mois, montant, moyen, reference, recuLe, debut }: Saisie, auteurId: string): Promise<"ok" | "chevauche"> {
  const fin = finPeriode(debut, mois);
  return db.$transaction(async (tx): Promise<"ok" | "chevauche"> => {
    await verrouillerDates(tx, restaurantId);
    if ((await tx.paiementSaas.count({ where: { restaurantId, annuleLe: null, debut: { lte: fin }, fin: { gte: debut } } })) > 0) return "chevauche";
    const { offre } = await tx.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { offre: true } });
    const paiement = await tx.paiementSaas.create({ data: { restaurantId, offre, montantFcfa: montant, moyen, reference, recuLe, debut, fin, saisiParId: auteurId } });
    await journaliser(
      { restaurantId, auteurId, action: "saas.paiement", cible: `PaiementSaas:${paiement.id}`, apres: { offre, montantFcfa: montant, moyen, recuLe: ecrireJour(recuLe), debut: ecrireJour(debut), fin: ecrireJour(fin) } },
      tx,
    );
    return "ok";
  });
}

export async function annulerPaiementSaas(restaurantId: string, paiementId: string, motif: string, auteurId: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.paiementSaas.updateMany({ where: { id: paiementId, restaurantId, annuleLe: null }, data: { annuleLe: new Date(), annuleParId: auteurId, motifAnnulation: motif } });
    if (count === 0) return false;
    await journaliser({ restaurantId, auteurId, action: "saas.paiement_annule", cible: `PaiementSaas:${paiementId}`, apres: { motif } }, tx);
    return true;
  });
}

/** Fixe le dernier jour de la période d'essai. */
export async function fixerEssai(restaurantId: string, essaiJusquau: Date, auteurId: string) {
  await db.$transaction(async (tx) => {
    const { essaiJusquau: avant } = await tx.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { essaiJusquau: true } });
    await tx.restaurant.update({ where: { id: restaurantId }, data: { essaiJusquau } });
    await journaliser(
      { restaurantId, auteurId, action: "saas.essai_change", cible: `Restaurant:${restaurantId}`, avant: { essaiJusquau: avant && ecrireJour(avant) }, apres: { essaiJusquau: ecrireJour(essaiJusquau) } },
      tx,
    );
  });
}

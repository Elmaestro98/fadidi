import "server-only";
import { StatutAbonnement, type MoyenPaiement } from "@prisma/client";
import { resteAPayer } from "@/lib/abonnements/reste";
import { journaliser } from "@/lib/audit";
import { db } from "@/lib/db";
import { verrouillerDates } from "@/lib/fermetures/verrou";

/** Ce que doit chaque client actif du restaurant, en FCFA. Ceux qui ne doivent rien n'y sont pas. */
export async function lireDettes(restaurantId: string): Promise<Map<string, number>> {
  const lignes = await db.$queryRaw<{ clientId: string; reste: number }[]>`
    SELECT d."clientId", sum(d.reste)::int AS reste
    FROM (
      SELECT a."clientId", a."prixFcfa" - COALESCE((
        SELECT sum(CASE WHEN p."nature" = 'REMBOURSEMENT' THEN -p."montantFcfa" ELSE p."montantFcfa" END)
        FROM "Paiement" p WHERE p."abonnementId" = a."id" AND p."restaurantId" = ${restaurantId}), 0) AS reste
      FROM "Abonnement" a
      WHERE a."restaurantId" = ${restaurantId} AND a."statut" <> 'ANNULE'
        AND EXISTS (SELECT 1 FROM "Membre" m WHERE m."utilisateurId" = a."clientId" AND m."restaurantId" = ${restaurantId} AND m."role" = 'CLIENT' AND m."actif")
    ) d
    WHERE d.reste > 0
    GROUP BY d."clientId"`;
  return new Map(lignes.map((l) => [l.clientId, l.reste]));
}

/** Ce client doit-il encore de l'argent à ce restaurant ? Pour le rappel affiché au serveur. */
export async function doitEncore(restaurantId: string, clientId: string): Promise<boolean> {
  const abonnements = await db.abonnement.findMany({
    where: { restaurantId, clientId, statut: { not: StatutAbonnement.ANNULE } },
    select: { prixFcfa: true, statut: true, paiements: { where: { restaurantId }, select: { nature: true, montantFcfa: true } } },
  });
  return abonnements.some((a) => resteAPayer(a, a.paiements) > 0);
}

type Versement = { cle: string; restaurantId: string; auteurId: string; abonnementId: string; montant: number; moyen: MoyenPaiement; reference: string | null };

/** Note un versement sur un abonnement pas entièrement payé. « trop » : plus que ce que le client doit. */
export async function encaisserReste({ cle, restaurantId, auteurId, abonnementId, montant, moyen, reference }: Versement): Promise<"ok" | "trop" | "impossible"> {
  return db.$transaction(async (tx) => {
    // Même verrou qu'une vente et qu'une annulation : deux versements au même instant passent l'un après l'autre.
    await verrouillerDates(tx, restaurantId);
    const abonnement = await tx.abonnement.findFirst({
      where: { id: abonnementId, restaurantId, statut: { not: StatutAbonnement.ANNULE } },
      select: { prixFcfa: true, statut: true, paiements: { where: { restaurantId }, select: { id: true, nature: true, montantFcfa: true } } },
    });
    if (!abonnement) return "impossible";
    // Double envoi du même formulaire.
    if (abonnement.paiements.some((p) => p.id === cle)) return "ok";
    const reste = resteAPayer(abonnement, abonnement.paiements);
    if (montant > reste) return "trop";
    await tx.paiement.create({ data: { id: cle, restaurantId, abonnementId, montantFcfa: montant, moyen, reference, encaisseParId: auteurId } });
    await journaliser({ restaurantId, auteurId, action: "paiement.encaisse", cible: `Abonnement:${abonnementId}`, avant: { resteFcfa: reste }, apres: { resteFcfa: reste - montant, montantFcfa: montant, moyen } }, tx);
    return "ok";
  });
}

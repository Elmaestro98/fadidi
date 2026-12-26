import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, StatutFermeture, type Formule, type MoyenPaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { aujourdhui, ajouterJours } from "@/lib/dates";
import { calculerDateFin, type FermetureCalcul } from "@/lib/fermetures/calcul";

/** Fermetures confirmées qui peuvent encore prolonger un abonnement vendu aujourd'hui. */
export async function lireFermeturesAVenir(restaurantId: string, client: Prisma.TransactionClient = db): Promise<FermetureCalcul[]> {
  return client.fermeture.findMany({
    where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateFin: { gte: aujourdhui() } },
    select: { id: true, dateDebut: true, dateFin: true, creneaux: true },
    orderBy: { dateDebut: "asc" },
  });
}

/** Date de fin si la formule est vendue aujourd'hui. */
export function dateFinSiVendue(formule: Pick<Formule, "dureeJours" | "creneaux">, fermetures: FermetureCalcul[]) {
  return calculerDateFin({ dateDebut: aujourdhui(), dureeJours: formule.dureeJours, creneaux: formule.creneaux, fermetures });
}

type Vente = {
  /** Clé créée à l'affichage du formulaire : un double envoi ne crée jamais deux abonnements. */
  cle: string;
  restaurantId: string;
  vendeurId: string;
  clientId: string;
  formuleId: string;
  moyen: MoyenPaiement;
  reference: string | null;
};

/**
 * Enregistre un abonnement et son paiement en une seule transaction (F-42). Renvoie l'identifiant de
 * l'abonnement, ou null si la formule n'est plus en vente. Le prix et les conditions viennent de la base.
 */
export async function enregistrerVente(vente: Vente): Promise<string | null> {
  const { restaurantId, vendeurId, clientId, formuleId, moyen, reference } = vente;

  const dejaVendu = async () => {
    const existant = await db.abonnement.findFirst({ where: { id: vente.cle, restaurantId }, select: { clientId: true, formuleId: true } });
    if (!existant) return null;
    return existant.clientId === clientId && existant.formuleId === formuleId ? "meme" : "autre";
  };

  const deja = await dejaVendu();
  if (deja === "meme") return vente.cle;
  // Même formulaire réutilisé pour une autre vente (bouton Précédent) : c'est bien une nouvelle vente.
  const id = deja === "autre" ? randomUUID() : vente.cle;

  try {
    return await db.$transaction(async (tx) => {
      const formule = await tx.formule.findFirst({ where: { id: formuleId, restaurantId, archiveeLe: null } });
      if (!formule) return null;

      const debut = aujourdhui();
      const { dateFin, joursParFermeture } = dateFinSiVendue(formule, await lireFermeturesAVenir(restaurantId, tx));

      await tx.abonnement.create({
        data: {
          id,
          restaurantId,
          clientId,
          formuleId,
          nomFormule: formule.nom,
          type: formule.type,
          prixFcfa: formule.prixFcfa,
          nombreRepas: formule.nombreRepas,
          dureeJours: formule.dureeJours,
          maxParJour: formule.maxParJour,
          creneaux: formule.creneaux,
          dateDebut: debut,
          dateFin,
          repasRestants: formule.nombreRepas,
          venduParId: vendeurId,
        },
      });

      // Une formule offerte (0 FCFA) n'a pas de paiement : la base refuse les montants nuls.
      if (formule.prixFcfa > 0) {
        await tx.paiement.create({
          data: { restaurantId, abonnementId: id, montantFcfa: formule.prixFcfa, moyen, reference, encaisseParId: vendeurId },
        });
      }

      // Une ligne par fermeture déjà connue qui recule la date de fin (cahier 5.6).
      let fin = ajouterJours(debut, formule.dureeJours - 1);
      const prolongations: Prisma.ProlongationCreateManyInput[] = [];
      for (const [fermetureId, joursAjoutes] of joursParFermeture) {
        const nouvelleFin = ajouterJours(fin, joursAjoutes);
        prolongations.push({ restaurantId, abonnementId: id, fermetureId, joursAjoutes, ancienneFin: fin, nouvelleFin });
        fin = nouvelleFin;
      }
      if (prolongations.length > 0) await tx.prolongation.createMany({ data: prolongations });

      await journaliser(
        {
          restaurantId,
          auteurId: vendeurId,
          action: "abonnement.vendu",
          cible: `Abonnement:${id}`,
          apres: { clientId, formuleId, formule: formule.nom, version: formule.version, prixFcfa: formule.prixFcfa, moyen, dateFin: dateFin.toISOString().slice(0, 10) },
        },
        tx,
      );
      return id;
    });
  } catch (erreur) {
    // Deux envois au même instant : le second trouve la vente déjà faite par le premier.
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002" && (await dejaVendu()) === "meme") return id;
    throw erreur;
  }
}

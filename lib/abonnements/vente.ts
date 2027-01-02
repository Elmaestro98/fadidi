import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, StatutAbonnement, StatutFermeture, type Formule, type MoyenPaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { offrePermetVente } from "@/lib/abonnements/limite";
import { aujourdhui, ajouterJours } from "@/lib/dates";
import { formaterDate } from "@/lib/format";
import { calculerDateFin, type FermetureCalcul } from "@/lib/fermetures/calcul";
import { verrouillerDates } from "@/lib/fermetures/verrou";

/** Fermetures confirmées qui peuvent encore prolonger un abonnement vendu aujourd'hui. */
export async function lireFermeturesAVenir(restaurantId: string, client: Prisma.TransactionClient = db): Promise<FermetureCalcul[]> {
  return client.fermeture.findMany({
    where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateFin: { gte: aujourdhui() } },
    select: { id: true, dateDebut: true, dateFin: true, creneaux: true },
    orderBy: { dateDebut: "asc" },
  });
}

/** Date de fin si la formule est vendue maintenant et commence à cette date. */
export function dateFinSiVendue(formule: Pick<Formule, "dureeJours" | "creneaux">, fermetures: FermetureCalcul[], dateDebut: Date = aujourdhui()) {
  return calculerDateFin({ dateDebut, dureeJours: formule.dureeJours, creneaux: formule.creneaux, fermetures });
}

/** Dernier abonnement en cours (ou déjà renouvelé) du client dans ce restaurant : le suivant s'enchaîne après lui. */
async function dernierEnCours(restaurantId: string, clientId: string, client: Prisma.TransactionClient = db) {
  return client.abonnement.findFirst({
    where: { restaurantId, clientId, statut: StatutAbonnement.ACTIF, dateFin: { gte: aujourdhui() } },
    orderBy: { dateFin: "desc" },
    select: { nomFormule: true, repasRestants: true, dateFin: true },
  });
}

/** Ce que l'écran de vente montre quand le client a déjà un abonnement en cours. */
export type Renouvellement = {
  telephone: string;
  formule: string;
  repasRestants: number | null;
  fin: string;
  /** Lendemain de la fin, déjà mis en forme. */
  debut: string;
  /** Date de fin de chaque formule en vente si elle commence ce lendemain. */
  dateFinParFormule: Record<string, string>;
};

/** Prépare le choix de la date de début, ou null si le client n'a rien en cours. */
export async function lireRenouvellement(restaurantId: string, clientId: string, telephone: string): Promise<Renouvellement | null> {
  const [enCours, formules, fermetures] = await Promise.all([
    dernierEnCours(restaurantId, clientId),
    db.formule.findMany({ where: { restaurantId, archiveeLe: null }, select: { id: true, dureeJours: true, creneaux: true } }),
    lireFermeturesAVenir(restaurantId),
  ]);
  if (!enCours) return null;
  const debut = ajouterJours(enCours.dateFin, 1);
  return {
    telephone,
    formule: enCours.nomFormule,
    repasRestants: enCours.repasRestants,
    fin: formaterDate(enCours.dateFin),
    debut: formaterDate(debut),
    dateFinParFormule: Object.fromEntries(formules.map((f) => [f.id, formaterDate(dateFinSiVendue(f, fermetures, debut).dateFin)])),
  };
}

type Vente = {
  /** Clé créée à l'affichage du formulaire : un double envoi ne crée jamais deux abonnements. */
  cle: string;
  restaurantId: string;
  vendeurId: string;
  clientId: string;
  formuleId: string;
  moyen: MoyenPaiement;
  /** FCFA reçus maintenant, entre 0 et le prix ; absent : tout est payé. */
  recu?: number;
  reference: string | null;
  /** « lendemain » : après la fin de l'abonnement en cours ; sans abonnement en cours, aujourd'hui. */
  debut: "lendemain" | "aujourdhui";
};

export type ResultatVente = { ok: true; id: string } | { ok: false; raison: "formuleRetiree" | "offre" | "montantRecu" };

/**
 * Enregistre un abonnement et son paiement en une seule transaction (F-42). Renvoie l'identifiant de
 * l'abonnement, ou la raison du refus. Le prix et les conditions viennent de la base.
 */
export async function enregistrerVente(vente: Vente): Promise<ResultatVente> {
  const { restaurantId, vendeurId, clientId, formuleId, moyen, reference } = vente;

  const dejaVendu = async () => {
    const existant = await db.abonnement.findFirst({ where: { id: vente.cle, restaurantId }, select: { clientId: true, formuleId: true } });
    if (!existant) return null;
    return existant.clientId === clientId && existant.formuleId === formuleId ? "meme" : "autre";
  };

  const deja = await dejaVendu();
  if (deja === "meme") return { ok: true, id: vente.cle };
  // Même formulaire réutilisé pour une autre vente (bouton Précédent) : c'est bien une nouvelle vente.
  const id = deja === "autre" ? randomUUID() : vente.cle;

  try {
    return await db.$transaction(async (tx): Promise<ResultatVente> => {
      // Une fermeture déclarée au même instant est soit déjà visible ici, soit appliquée juste après la vente.
      await verrouillerDates(tx, restaurantId);
      const formule = await tx.formule.findFirst({ where: { id: formuleId, restaurantId, archiveeLe: null } });
      if (!formule) return { ok: false, raison: "formuleRetiree" };
      const recu = vente.recu ?? formule.prixFcfa;
      if (recu < 0 || recu > formule.prixFcfa) return { ok: false, raison: "montantRecu" };
      // Dans la transaction : deux ventes au même instant ne dépassent pas la limite de l'offre.
      if (!(await offrePermetVente(restaurantId, clientId, tx))) return { ok: false, raison: "offre" };

      // Relu ici, dans la transaction : la date affichée à l'écran n'est jamais reprise telle quelle.
      const enCours = vente.debut === "lendemain" ? await dernierEnCours(restaurantId, clientId, tx) : null;
      const debut = enCours ? ajouterJours(enCours.dateFin, 1) : aujourdhui();
      const { dateFin, joursParFermeture } = dateFinSiVendue(formule, await lireFermeturesAVenir(restaurantId, tx), debut);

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

      // Formule offerte, ou client qui paiera plus tard : pas de ligne, la base refuse les montants nuls.
      if (recu > 0) {
        await tx.paiement.create({
          data: { restaurantId, abonnementId: id, montantFcfa: recu, moyen, reference, encaisseParId: vendeurId },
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
          apres: { clientId, formuleId, formule: formule.nom, version: formule.version, prixFcfa: formule.prixFcfa, recuFcfa: recu, moyen, dateDebut: debut.toISOString().slice(0, 10), dateFin: dateFin.toISOString().slice(0, 10) },
        },
        tx,
      );
      return { ok: true, id };
    });
  } catch (erreur) {
    // Deux envois au même instant : le second trouve la vente déjà faite par le premier.
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002" && (await dejaVendu()) === "meme") return { ok: true, id };
    throw erreur;
  }
}

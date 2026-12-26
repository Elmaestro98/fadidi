import "server-only";
import { Prisma, StatutAbonnement, StatutFermeture, type Creneau, type MotifFermeture, type OrigineFermeture } from "@prisma/client";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import type { FermetureCalcul } from "@/lib/fermetures/calcul";
import { recalculer } from "@/lib/fermetures/recalcul";
import { ecrireJour, JOURS_APRES_COUP } from "@/lib/fermetures/validation";
import { verrouillerDates } from "@/lib/fermetures/verrou";

export type Saisie = { dateDebut: Date; dateFin: Date; creneaux: Creneau[]; motif: MotifFermeture; precision: string | null };
type Auteur = { restaurantId: string; auteurId: string };
export type Resultat = { ok: true; id: string } | { ok: false; raison: "chevauche" | "introuvable" };

const TRANSACTION = { timeout: 20_000, maxWait: 10_000 };

function lireConfirmees(restaurantId: string, client: Prisma.TransactionClient): Promise<FermetureCalcul[]> {
  return client.fermeture.findMany({
    where: { restaurantId, statut: StatutFermeture.CONFIRMEE },
    select: { id: true, dateDebut: true, dateFin: true, creneaux: true },
    orderBy: { dateDebut: "asc" },
  });
}

/** Changements de dates si la liste des fermetures passe d'`avant` à `apres`, à partir du jour `depuis`. */
async function calculerChangements(restaurantId: string, client: Prisma.TransactionClient, avant: FermetureCalcul[], apres: FermetureCalcul[], depuis: Date) {
  const abonnements = await client.abonnement.findMany({
    where: {
      restaurantId,
      // ACTIF reste écrit après la date de fin : une fermeture saisie après coup peut donc rouvrir un
      // abonnement tout juste expiré. ÉPUISÉ compte aussi : le gérant peut encore lui rendre un repas.
      statut: { in: [StatutAbonnement.ACTIF, StatutAbonnement.EPUISE] },
      dateFin: { gte: depuis },
    },
    select: { id: true, clientId: true, dateDebut: true, dateFin: true, dureeJours: true, creneaux: true },
  });
  return recalculer(abonnements, avant, apres, aujourdhui());
}

/** Écrit les nouvelles dates en une seule requête, et une ligne Prolongation par abonnement prolongé ou réduit. */
async function appliquer(tx: Prisma.TransactionClient, restaurantId: string, fermetureId: string, avant: FermetureCalcul[], apres: FermetureCalcul[], depuis: Date) {
  const changements = await calculerChangements(restaurantId, tx, avant, apres, depuis);
  if (changements.length > 0) {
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
        .map((c) => ({ restaurantId, abonnementId: c.id, fermetureId, joursAjoutes: c.jours, ancienneFin: c.ancienneFin, nouvelleFin: c.nouvelleFin })),
    });
  }
  return changements.length;
}

const chevauche = (f: FermetureCalcul, s: Saisie) => f.dateDebut <= s.dateFin && s.dateDebut <= f.dateFin && f.creneaux.some((c) => s.creneaux.includes(c));
const plusTot = (a: Date, b: Date) => (a < b ? a : b);
const pourJournal = (f: Omit<Saisie, "motif"> & { motif: string }) => ({
  dateDebut: ecrireJour(f.dateDebut),
  dateFin: ecrireJour(f.dateFin),
  creneaux: f.creneaux,
  motif: f.motif,
  precision: f.precision,
});

/** Encore modifiable ou annulable : elle se termine dans le futur, ou s'est terminée il y a 7 jours au plus. */
export const estModifiable = (f: { dateFin: Date }) => f.dateFin >= ajouterJours(aujourdhui(), -JOURS_APRES_COUP);

/** Déclare une fermeture confirmée et prolonge les abonnements concernés (F-51). */
export async function declarerFermeture({ restaurantId, auteurId }: Auteur, saisie: Saisie, origine: OrigineFermeture): Promise<Resultat> {
  return db.$transaction(async (tx) => {
    await verrouillerDates(tx, restaurantId);
    const avant = await lireConfirmees(restaurantId, tx);
    if (avant.some((f) => chevauche(f, saisie))) return { ok: false, raison: "chevauche" };

    const fermeture = await tx.fermeture.create({ data: { ...saisie, restaurantId, origine, statut: StatutFermeture.CONFIRMEE, saisieParId: auteurId } });
    const abonnements = await appliquer(tx, restaurantId, fermeture.id, avant, [...avant, fermeture], saisie.dateDebut);
    await journaliser({ restaurantId, auteurId, action: "fermeture.declaree", cible: `Fermeture:${fermeture.id}`, apres: { ...pourJournal(saisie), origine, abonnements } }, tx);
    return { ok: true, id: fermeture.id };
  }, TRANSACTION);
}

/** Change les dates, les créneaux ou le motif d'une fermeture ; les prolongations sont ajustées par de nouvelles lignes. */
export async function modifierFermeture({ restaurantId, auteurId }: Auteur, id: string, demande: Saisie): Promise<Resultat> {
  return db.$transaction(async (tx) => {
    await verrouillerDates(tx, restaurantId);
    const actuelle = await tx.fermeture.findFirst({ where: { id, restaurantId, statut: StatutFermeture.CONFIRMEE } });
    if (!actuelle || !estModifiable(actuelle)) return { ok: false, raison: "introuvable" };
    // Une fête garde son nom : c'est lui qui évite de la proposer de nouveau.
    const saisie = actuelle.origine === "FETE_PROPOSEE" ? { ...demande, precision: actuelle.precision } : demande;
    const avant = await lireConfirmees(restaurantId, tx);
    const autres = avant.filter((f) => f.id !== id);
    if (autres.some((f) => chevauche(f, saisie))) return { ok: false, raison: "chevauche" };

    await tx.fermeture.update({ where: { id }, data: saisie });
    const abonnements = await appliquer(tx, restaurantId, id, avant, [...autres, { id, ...saisie }], plusTot(actuelle.dateDebut, saisie.dateDebut));
    await journaliser({ restaurantId, auteurId, action: "fermeture.modifiee", cible: `Fermeture:${id}`, avant: pourJournal(actuelle), apres: { ...pourJournal(saisie), abonnements } }, tx);
    return { ok: true, id };
  }, TRANSACTION);
}

/**
 * Rouvre le restaurant. Fermeture commencée avant aujourd'hui et toujours en cours : elle s'arrête hier, les
 * jours vraiment fermés restent comptés. Sinon elle est annulée en entier (jamais effacée).
 */
export async function rouvrir({ restaurantId, auteurId }: Auteur, id: string): Promise<Resultat> {
  return db.$transaction(async (tx) => {
    await verrouillerDates(tx, restaurantId);
    const actuelle = await tx.fermeture.findFirst({ where: { id, restaurantId, statut: StatutFermeture.CONFIRMEE } });
    if (!actuelle || !estModifiable(actuelle)) return { ok: false, raison: "introuvable" };
    const avant = await lireConfirmees(restaurantId, tx);
    const autres = avant.filter((f) => f.id !== id);
    const auj = aujourdhui();
    const enCours = actuelle.dateDebut < auj && actuelle.dateFin >= auj;
    const dateFin = ajouterJours(auj, -1);

    await tx.fermeture.update({ where: { id }, data: enCours ? { dateFin } : { statut: StatutFermeture.ANNULEE, annuleLe: new Date(), annuleParId: auteurId } });
    const apres = enCours ? [...autres, { ...actuelle, dateFin }] : autres;
    const abonnements = await appliquer(tx, restaurantId, id, avant, apres, actuelle.dateDebut);
    await journaliser(
      { restaurantId, auteurId, action: enCours ? "fermeture.ecourtee" : "fermeture.annulee", cible: `Fermeture:${id}`, avant: pourJournal(actuelle), apres: { dateFin: enCours ? ecrireJour(dateFin) : null, abonnements } },
      tx,
    );
    return { ok: true, id };
  }, TRANSACTION);
}

/** « Non » à une fête proposée : on garde la réponse, sans fermer ni prolonger quoi que ce soit. */
export async function refuserFete({ restaurantId, auteurId }: Auteur, fete: { nom: string; motif: MotifFermeture; date: Date }) {
  await db.$transaction(async (tx) => {
    await verrouillerDates(tx, restaurantId);
    const deja = await tx.fermeture.count({ where: { restaurantId, origine: "FETE_PROPOSEE", precision: fete.nom, dateDebut: fete.date } });
    if (deja > 0) return;
    const refus = await tx.fermeture.create({
      data: {
        restaurantId,
        dateDebut: fete.date,
        dateFin: fete.date,
        creneaux: ["MIDI", "SOIR"],
        motif: fete.motif,
        precision: fete.nom,
        origine: "FETE_PROPOSEE",
        statut: StatutFermeture.ANNULEE,
        annuleLe: new Date(),
        annuleParId: auteurId,
      },
    });
    await journaliser({ restaurantId, auteurId, action: "fermeture.fete_refusee", cible: `Fermeture:${refus.id}`, apres: { fete: fete.nom, date: ecrireJour(fete.date) } }, tx);
  });
}

/** Nombre d'abonnements dont la date de fin reculerait, sans rien écrire (aperçu avant de valider). */
export async function simulerFermeture(restaurantId: string, id: string | null, saisie: Saisie): Promise<number> {
  const avant = await lireConfirmees(restaurantId, db);
  const actuelle = avant.find((f) => f.id === id);
  const apres = [...avant.filter((f) => f.id !== id), { ...saisie, id: id ?? "apercu" }];
  const changements = await calculerChangements(restaurantId, db, avant, apres, actuelle ? plusTot(actuelle.dateDebut, saisie.dateDebut) : saisie.dateDebut);
  return changements.filter((c) => c.jours !== 0).length;
}

import "server-only";
import { StatutAbonnement, StatutFermeture, type MotifPause, type Prisma } from "@prisma/client";
import { enCours } from "@/lib/abonnements/liste";
import { actionPause, type PeriodePause } from "@/lib/abonnements/pause-regles";
import { journaliser } from "@/lib/audit";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { ecrireChangements } from "@/lib/fermetures/ecriture";
import { recalculer } from "@/lib/fermetures/recalcul";
import { ecrireJour } from "@/lib/fermetures/validation";
import { verrouillerDates } from "@/lib/fermetures/verrou";

type Auteur = { restaurantId: string; auteurId: string };
type Cible = { id: string; clientId: string };
const TRANSACTION = { timeout: 15_000, maxWait: 10_000 };
const pourJournal = (p: PeriodePause) => ({ dateDebut: ecrireJour(p.dateDebut), dateFin: ecrireJour(p.dateFin) });

/** Nouvelles dates si les pauses de cet abonnement deviennent `apres`. Le renouvellement déjà payé est décalé d'autant. */
async function calculer(tx: Prisma.TransactionClient, restaurantId: string, cible: Cible, apres: PeriodePause[], depuis: Date) {
  const [abonnements, fermetures] = await Promise.all([
    tx.abonnement.findMany({
      where: { restaurantId, clientId: cible.clientId, statut: { in: [StatutAbonnement.ACTIF, StatutAbonnement.EPUISE] }, dateFin: { gte: depuis } },
      select: { id: true, clientId: true, dateDebut: true, dateFin: true, dureeJours: true, creneaux: true, pauses: { where: { annuleeLe: null }, select: { dateDebut: true, dateFin: true } } },
    }),
    tx.fermeture.findMany({ where: { restaurantId, statut: StatutFermeture.CONFIRMEE }, orderBy: { dateDebut: "asc" }, select: { id: true, dateDebut: true, dateFin: true, creneaux: true } }),
  ]);
  return recalculer(
    abonnements.map((a) => (a.id === cible.id ? { ...a, pausesApres: apres } : a)),
    fermetures,
    fermetures,
    aujourdhui(),
  );
}

export type RefusPause = "introuvable" | "deja" | "horsPeriode" | "repas";
export type ResultatPause = { ok: true; dateFin: Date } | { ok: false; raison: RefusPause };

/** Cet abonnement du restaurant peut-il être mis en pause à ces dates ? Sert aussi à la demande du client. */
export async function verifierPause(tx: Prisma.TransactionClient, { restaurantId, abonnementId }: { restaurantId: string; abonnementId: string }, { dateDebut, dateFin }: PeriodePause) {
  const auj = aujourdhui();
  const refuser = (raison: RefusPause) => ({ ok: false as const, raison });
  const a = await tx.abonnement.findFirst({
    where: { ...enCours(restaurantId), id: abonnementId, dateDebut: { lte: auj } },
    select: { id: true, clientId: true, dateDebut: true, dateFin: true, pauses: { where: { annuleeLe: null }, select: { dateDebut: true, dateFin: true } } },
  });
  if (!a) return refuser("introuvable");
  // Une seule pause à la fois, après les précédentes.
  if (a.pauses.some((p) => p.dateFin >= auj || p.dateFin >= dateDebut)) return refuser("deja");
  if (dateDebut < a.dateDebut || dateDebut > a.dateFin) return refuser("horsPeriode");
  const repas = await tx.repas.count({ where: { restaurantId, abonnementId, dateHeure: { gte: dateDebut, lt: ajouterJours(dateFin, 1) }, corrections: { none: {} } } });
  return repas > 0 ? refuser("repas") : { ok: true as const, abonnement: a };
}

/**
 * Met un abonnement en cours en pause (F-10, cahier 5.2) : aucun repas pendant ces jours, et la date de fin
 * recule d'autant. Un jour où le restaurant est aussi fermé ne compte qu'une fois (cahier 5.6).
 */
export async function mettreEnPause({ restaurantId, auteurId }: Auteur, abonnementId: string, saisie: PeriodePause & { motif: MotifPause }): Promise<ResultatPause> {
  const { dateDebut, dateFin } = saisie;
  return db.$transaction(async (tx): Promise<ResultatPause> => {
    await verrouillerDates(tx, restaurantId);
    const auj = aujourdhui();
    const controle = await verifierPause(tx, { restaurantId, abonnementId }, saisie);
    if (!controle.ok) return controle;
    const a = controle.abonnement;

    const changements = await calculer(tx, restaurantId, a, [...a.pauses, { dateDebut, dateFin }], dateDebut);
    const pause = await tx.pause.create({ data: { ...saisie, restaurantId, abonnementId, creeParId: auteurId } });
    await ecrireChangements(tx, restaurantId, { pauseId: pause.id }, changements);

    // Ses plats choisis pour ces jours ne doivent plus compter dans les repas à préparer, sauf avec un autre abonnement.
    const autres = await tx.abonnement.count({ where: { ...enCours(restaurantId), clientId: a.clientId, id: { not: abonnementId }, dateDebut: { lte: dateFin } } });
    if (autres === 0) await tx.choixPlat.deleteMany({ where: { restaurantId, clientId: a.clientId, menu: { jour: { gte: dateDebut < auj ? auj : dateDebut, lte: dateFin } } } });

    const nouvelleFin = changements.find((c) => c.id === abonnementId)?.nouvelleFin ?? a.dateFin;
    await journaliser(
      { restaurantId, auteurId, action: "pause.creee", cible: `Abonnement:${abonnementId}`, avant: { fin: ecrireJour(a.dateFin) }, apres: { ...pourJournal(saisie), motif: saisie.motif, fin: ecrireJour(nouvelleFin) } },
      tx,
    );
    return { ok: true, dateFin: nouvelleFin };
  }, TRANSACTION);
}

/** Abonnements commencés de ce client que cette pause concerne. Ceux qui finissent avant, ou déjà en pause, sont laissés. */
export async function trouverPausables(tx: Prisma.TransactionClient, restaurantId: string, clientId: string, periode: PeriodePause): Promise<{ ok: true; ids: string[] } | { ok: false; raison: RefusPause }> {
  const abonnements = await tx.abonnement.findMany({ where: { ...enCours(restaurantId), clientId, dateDebut: { lte: aujourdhui() } }, orderBy: { dateFin: "asc" }, select: { id: true } });
  const ids: string[] = [];
  let refus: RefusPause = "introuvable";
  for (const { id } of abonnements) {
    const controle = await verifierPause(tx, { restaurantId, abonnementId: id }, periode);
    if (controle.ok) ids.push(id);
    // Il a mangé pendant ces jours : aucun de ses abonnements n'était vraiment en pause.
    else if (controle.raison === "repas") return controle;
    else refus = controle.raison;
  }
  return ids.length > 0 ? { ok: true, ids } : { ok: false, raison: refus };
}

/** Met en pause tous les abonnements concernés d'un client, après sa demande. `dateFin` : la plus tardive. */
export async function mettreClientEnPause(auteur: Auteur, clientId: string, saisie: PeriodePause & { motif: MotifPause }): Promise<ResultatPause> {
  const pausables = await trouverPausables(db, auteur.restaurantId, clientId, saisie);
  if (!pausables.ok) return pausables;
  let dateFin = saisie.dateFin;
  for (const id of pausables.ids) {
    const resultat = await mettreEnPause(auteur, id, saisie);
    // « deja » : un autre gérant vient d'accepter la même demande.
    if (!resultat.ok && resultat.raison !== "deja") return resultat;
    if (resultat.ok && resultat.dateFin > dateFin) dateFin = resultat.dateFin;
  }
  return { ok: true, dateFin };
}

/**
 * « Reprendre » : la pause en cours s'arrête hier, les jours déjà passés restent comptés. « Annuler » : elle ne
 * compte plus du tout, mais sa ligne reste (règle absolue 5). `action` est celle que le gérant a vue : un double
 * appui ne peut donc pas annuler la pause qu'il vient d'arrêter.
 */
export async function arreterPause({ restaurantId, auteurId }: Auteur, pauseId: string, action: "reprendre" | "annuler"): Promise<"ok" | "introuvable"> {
  return db.$transaction(async (tx) => {
    await verrouillerDates(tx, restaurantId);
    const auj = aujourdhui();
    const pause = await tx.pause.findFirst({
      where: { id: pauseId, restaurantId, annuleeLe: null, abonnement: { statut: { in: [StatutAbonnement.ACTIF, StatutAbonnement.EPUISE] } } },
      include: { abonnement: { select: { id: true, clientId: true, pauses: { where: { annuleeLe: null, id: { not: pauseId } }, select: { dateDebut: true, dateFin: true } } } } },
    });
    if (!pause || actionPause(pause, auj) !== action) return "introuvable";
    const { abonnement } = pause;
    const ecourtee = { dateDebut: pause.dateDebut, dateFin: ajouterJours(auj, -1) };

    const changements = await calculer(tx, restaurantId, abonnement, action === "reprendre" ? [...abonnement.pauses, ecourtee] : abonnement.pauses, pause.dateDebut);
    await tx.pause.update({ where: { id: pauseId }, data: action === "reprendre" ? { dateFin: ecourtee.dateFin } : { annuleeLe: new Date(), annuleeParId: auteurId } });
    await ecrireChangements(tx, restaurantId, { pauseId }, changements);
    await journaliser(
      { restaurantId, auteurId, action: action === "reprendre" ? "pause.ecourtee" : "pause.annulee", cible: `Abonnement:${abonnement.id}`, avant: pourJournal(pause), apres: action === "reprendre" ? pourJournal(ecourtee) : undefined },
      tx,
    );
    return "ok";
  }, TRANSACTION);
}

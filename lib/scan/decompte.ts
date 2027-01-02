import "server-only";
import { Prisma, StatutAbonnement, StatutFermeture, type Creneau, type ModeRepas, type Restaurant } from "@prisma/client";
import { doitEncore } from "@/lib/abonnements/encaissement";
import { couvrant, pausesDu } from "@/lib/abonnements/pause-regles";
import { lirePhotoClient } from "@/lib/abonnements/photo-client";
import { journaliser } from "@/lib/audit";
import { ajouterJours, aujourdhui, jour } from "@/lib/dates";
import { db } from "@/lib/db";
import { calculerDateFin } from "@/lib/fermetures/calcul";
import { ecrireJour } from "@/lib/fermetures/validation";
import { verrouillerDates } from "@/lib/fermetures/verrou";
import { formaterDate, formaterHeure } from "@/lib/format";
import { lireChoixDuJour } from "@/lib/menu/choix-service";
import { creneauxRamadan, platAServir } from "@/lib/ramadan/regles";
import { lirePeriodeDuJour, type Periode } from "@/lib/ramadan/service";
import { lireHoraires } from "@/lib/restaurant/profil";
import { choisirAbonnement, creneauCourant, type Decision } from "@/lib/scan/regles";
import type { ReponseScan } from "@/lib/scan/types";

type Demande = {
  restaurant: Pick<Restaurant, "id" | "horaires">;
  /** Serveur ou gérant de la session. */
  serveurId: string;
  client: { id: string; nom: string };
  mode: ModeRepas;
  appareilClientId?: string;
  /** Numéro unique du jeton (« appareil:fenêtre »). Contrainte unique en base : deuxième barrière anti-rejeu. */
  jetonQr?: string;
  /** Scan fait sans réseau : le repas est jugé et daté à cette heure, pas à celle de l'envoi (F-22). */
  scanneLe?: Date;
};

/** Annule la transaction : le maximum du jour vient d'être atteint par un autre scan. */
class MaximumAtteint extends Error {}

const NON_ANNULE = { corrections: { none: {} } } as const;
const duJour = (jourJ: Date) => ({ dateHeure: { gte: jourJ, lt: ajouterJours(jourJ, 1) }, ...NON_ANNULE });

async function lireSituation(restaurantId: string, clientId: string, jourJ: Date, periodeLue: Promise<Periode | null>) {
  const [abonnements, fermetures, periode] = await Promise.all([
    db.abonnement.findMany({
      where: { restaurantId, clientId },
      orderBy: { dateFin: "desc" },
      take: 20,
      select: {
        id: true, nomFormule: true, nombreRepas: true, statut: true, dateDebut: true, dateFin: true, dureeJours: true, creneaux: true, maxParJour: true, repasRestants: true,
        pauses: pausesDu(jourJ),
        repas: { where: duJour(jourJ), select: { creneau: true } },
      },
    }),
    db.fermeture.findMany({ where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateDebut: { lte: jourJ }, dateFin: { gte: jourJ } }, select: { creneaux: true } }),
    periodeLue,
  ]);
  return {
    abonnements: abonnements.map(({ repas, ...a }) => ({
      ...a,
      prisAujourdhui: repas.length,
      /** Services de la formule vendue : ils servent au calcul des dates. Pendant le Ramadan, `creneaux` en accepte plus. */
      creneauxVendus: a.creneaux,
      creneaux: periode ? creneauxRamadan(a.creneaux) : a.creneaux,
    })),
    /** Services des repas déjà pris aujourd'hui, tous abonnements confondus. */
    servis: abonnements.flatMap((a) => a.repas.map((r) => r.creneau)),
    creneauxFermes: fermetures.flatMap((f) => f.creneaux),
  };
}

type AbonnementLu = Awaited<ReturnType<typeof lireSituation>>["abonnements"][number];

/**
 * Valide un repas (cahier 5.4, étapes 3 à 8). Seul code qui décompte un repas. À appeler après avoir vérifié
 * le serveur (étape 1) et le jeton (étape 2).
 */
export async function validerRepas(demande: Demande): Promise<ReponseScan> {
  const { restaurant, client } = demande;
  const maintenant = demande.scanneLe ?? new Date();
  const jourJ = jour(maintenant);
  // Pendant le Ramadan, les horaires de la période remplacent les horaires habituels (cahier 5.6).
  const periode = lirePeriodeDuJour(restaurant.id, jourJ);
  const service = periode.then((p) => creneauCourant(p?.horaires ?? lireHoraires(restaurant.horaires), maintenant));

  // Lus en parallèle pour ne pas ralentir le scan ; en cas d'échec, le repas est validé sans le plat, la photo ni le rappel.
  const choix = lireChoixDuJour(restaurant.id, client.id, jourJ).catch(() => []);
  const photo = lirePhotoClient(restaurant.id, client.id).catch(() => null);
  const doit = doitEncore(restaurant.id, client.id).catch(() => false);

  // Deux essais : si un autre scan a pris le dernier repas entre la lecture et le décompte, on relit.
  for (let essai = 0; essai < 2; essai++) {
    const situation = await lireSituation(restaurant.id, client.id, jourJ, periode);
    const creneau = await service;
    const decision = choisirAbonnement({ ...situation, creneau, jourJ });
    if (!decision.ok) return refuser(decision, client.nom);
    try {
      const fait = await decompter(demande, decision.abonnement, decision.avancer, creneau, jourJ);
      if (fait) {
        const plat = (await periode) ? platAServir(await choix, situation.servis, creneau) : ((await choix).find((c) => c.creneau === creneau)?.plat ?? null);
        return { ok: true, repasId: fait.repasId, nom: client.nom, formule: decision.abonnement.nomFormule, restants: fait.restants, total: decision.abonnement.nombreRepas, plat, photo: await photo, doit: await doit };
      }
    } catch (erreur) {
      if (erreur instanceof MaximumAtteint) return { ok: false, motif: "maxParJour", nom: client.nom };
      if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002" && demande.jetonQr) return refuserCodeUtilise(demande.jetonQr, restaurant.id, client.nom);
      throw erreur;
    }
  }
  return { ok: false, motif: "epuise", nom: client.nom };
}

function refuser(decision: Extract<Decision<AbonnementLu>, { ok: false }>, nom: string): ReponseScan {
  const date = decision.motif === "expire" ? decision.abonnement?.dateFin : decision.motif === "pause" ? decision.abonnement?.pauses.at(0)?.dateFin : undefined;
  const quand = date && formaterDate(date);
  return { ok: false, motif: decision.motif, nom, quand };
}

/** Code déjà consommé : dire quand, pour que le serveur sache si le repas est bien passé. */
export async function refuserCodeUtilise(jetonQr: string, restaurantId: string, nom: string): Promise<ReponseScan> {
  const repas = await db.repas.findFirst({ where: { jetonQr, restaurantId }, select: { dateHeure: true } });
  return { ok: false, motif: "codeUtilise", nom, quand: repas ? formaterHeure(repas.dateHeure) : undefined };
}

/**
 * Le décompte lui-même : une seule transaction, avec toutes les conditions dans le `where` de la mise à jour
 * (règle absolue 3). Null si l'abonnement a changé depuis la lecture.
 */
async function decompter(d: Demande, a: AbonnementLu, avancer: boolean, creneau: Creneau, jourJ: Date) {
  const restaurantId = d.restaurant.id;
  return db.$transaction(
    async (tx) => {
      let dates = {};
      if (avancer) {
        // Le renouvellement déjà payé commence aujourd'hui : sa fin est recalculée avec les fermetures connues.
        await verrouillerDates(tx, restaurantId);
        const fermetures = await tx.fermeture.findMany({
          where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateFin: { gte: jourJ } },
          orderBy: { dateDebut: "asc" },
          select: { id: true, dateDebut: true, dateFin: true, creneaux: true },
        });
        dates = { dateDebut: jourJ, dateFin: calculerDateFin({ dateDebut: jourJ, dureeJours: a.dureeJours, creneaux: a.creneauxVendus, fermetures }).dateFin };
      }

      const compte = a.repasRestants !== null;
      const [apres] = await tx.abonnement.updateManyAndReturn({
        where: {
          id: a.id,
          restaurantId,
          clientId: d.client.id,
          statut: StatutAbonnement.ACTIF,
          // Le service est déjà contrôlé par choisirAbonnement ; les conditions vendues ne changent jamais.
          creneaux: { equals: a.creneauxVendus },
          dateDebut: avancer ? { gt: jourJ } : { lte: jourJ },
          dateFin: { gte: jourJ },
          repasRestants: compte ? { gt: 0 } : null,
          pauses: { none: couvrant(jourJ) },
        },
        // Illimité : l'écriture ne change rien d'utile, mais verrouille la ligne pour le contrôle qui suit.
        data: { ...dates, ...(compte ? { repasRestants: { decrement: 1 } } : { updatedAt: new Date() }) },
        select: { repasRestants: true, dateDebut: true, dateFin: true },
      });
      if (!apres) return null;

      // La ligne est verrouillée : deux scans au même instant passent ici l'un après l'autre.
      const pris = await tx.repas.count({ where: { restaurantId, ...(avancer ? { clientId: d.client.id } : { abonnementId: a.id }), ...duJour(jourJ) } });
      if (pris >= a.maxParJour) throw new MaximumAtteint();

      const repas = await tx.repas.create({
        data: { restaurantId, abonnementId: a.id, clientId: d.client.id, serveurId: d.serveurId, creneau, mode: d.mode, appareilClientId: d.appareilClientId, jetonQr: d.jetonQr, dateHeure: d.scanneLe },
        select: { id: true },
      });
      if (d.scanneLe) {
        await journaliser({ restaurantId, auteurId: d.serveurId, action: "repas.hors_ligne", cible: `Repas:${repas.id}`, apres: { scanneLe: d.scanneLe.toISOString() } }, tx);
        // Jour déjà fini : ses chiffres sont figés pour le tableau de bord. Une date ancienne les fait recalculer.
        if (jourJ < aujourdhui()) await tx.statJournaliere.updateMany({ where: { restaurantId, jour: jourJ }, data: { updatedAt: jourJ } });
      }
      if (apres.repasRestants === 0) await tx.abonnement.update({ where: { id: a.id }, data: { statut: StatutAbonnement.EPUISE } });
      if (avancer) {
        await journaliser(
          {
            restaurantId,
            auteurId: d.serveurId,
            action: "abonnement.avance",
            cible: `Abonnement:${a.id}`,
            avant: { dateDebut: ecrireJour(a.dateDebut), dateFin: ecrireJour(a.dateFin) },
            apres: { dateDebut: ecrireJour(apres.dateDebut), dateFin: ecrireJour(apres.dateFin), raison: "abonnement précédent épuisé" },
          },
          tx,
        );
      }
      return { repasId: repas.id, restants: apres.repasRestants };
    },
    { maxWait: 5_000, timeout: 10_000 },
  );
}

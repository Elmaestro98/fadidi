import "server-only";
import { StatutFermeture } from "@prisma/client";
import { pauseDuJour } from "@/lib/abonnements/pause-regles";
import { resteAPayer } from "@/lib/abonnements/reste";
import { statutReel } from "@/lib/abonnements/statut";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";

/** Un repas annulé garde sa ligne : c'est la correction liée qui le dit (règle absolue 5). */
const NON_ANNULE = { corrections: { none: {} } } as const;

/**
 * Accueil du client dans UN de ses restaurants (F-02, F-12). `clientId` et `restaurantId` viennent de
 * exigerClient(), jamais de l'adresse de la page.
 */
export async function lireAccueil(clientId: string, restaurantId: string) {
  const auj = aujourdhui();
  const [abonnements, fermetures] = await Promise.all([
    db.abonnement.findMany({
      where: { clientId, restaurantId, statut: { not: "ANNULE" } },
      orderBy: { dateFin: "desc" },
      take: 10,
      select: {
        id: true,
        nomFormule: true,
        prixFcfa: true,
        paiements: { where: { restaurantId }, select: { nature: true, montantFcfa: true } },
        nombreRepas: true,
        repasRestants: true,
        maxParJour: true,
        creneaux: true,
        statut: true,
        dateDebut: true,
        dateFin: true,
        pauses: { where: { annuleeLe: null, dateFin: { gte: auj } }, orderBy: { dateDebut: "asc" }, select: { dateDebut: true, dateFin: true } },
        prolongations: { select: { joursAjoutes: true, fermetureId: true } },
        repas: { where: { dateHeure: { gte: auj, lt: ajouterJours(auj, 1) }, ...NON_ANNULE }, select: { id: true } },
      },
    }),
    db.fermeture.findMany({
      where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateFin: { gte: auj } },
      orderBy: { dateDebut: "asc" },
      take: 3,
      select: { id: true, dateDebut: true, dateFin: true, creneaux: true, motif: true, precision: true },
    }),
  ]);

  const lignes = abonnements
    .map(({ prolongations, repas, paiements, ...a }) => ({
      ...a,
      reste: resteAPayer(a, paiements),
      statut: statutReel(a, auj),
      /** Pause en cours aujourd'hui, sinon null. */
      pause: pauseDuJour(a.pauses, auj),
      pauseAVenir: a.pauses.find((p) => p.dateDebut > auj) ?? null,
      repasDuJour: repas.length,
      // Net : l'annulation d'une fermeture ou d'une pause ajoute une ligne négative au lieu d'effacer la première.
      joursGagnes: prolongations.reduce((n, p) => n + p.joursAjoutes, 0),
      fermetures: new Set(prolongations.map((p) => p.fermetureId)),
    }))
    // Celui qui expire le plus tôt d'abord, ceux en pause à la fin : c'est le premier que le scan décompte (cahier 5.2).
    .sort((x, y) => Number(x.pause !== null) - Number(y.pause !== null) || x.dateFin.getTime() - y.dateFin.getTime());

  return {
    /** En cours, même en pause. */
    actifs: lignes.filter((a) => a.statut === "ACTIF" || a.statut === "EN_PAUSE"),
    aVenir: lignes.filter((a) => a.statut === "A_VENIR"),
    /** Le dernier terminé, montré seulement s'il n'y a plus rien d'autre. */
    dernier: lignes.filter((a) => a.statut === "EPUISE" || a.statut === "EXPIRE").at(-1) ?? null,
    fermetures,
  };
}

/** Repas d'un mois et derniers paiements du client, dans tous ses restaurants (F-05). */
export async function lireHistorique(clientId: string, restaurantIds: string[], mois: Date) {
  const moisSuivant = new Date(Date.UTC(mois.getUTCFullYear(), mois.getUTCMonth() + 1, 1));
  const restaurantId = { in: restaurantIds };
  const [repas, paiements] = await Promise.all([
    db.repas.findMany({
      where: { clientId, restaurantId, dateHeure: { gte: mois, lt: moisSuivant } },
      orderBy: { dateHeure: "desc" },
      select: { id: true, dateHeure: true, creneau: true, restaurant: { select: { nom: true } }, corrections: { select: { id: true }, take: 1 } },
    }),
    db.paiement.findMany({
      where: { restaurantId, abonnement: { clientId } },
      orderBy: { payeLe: "desc" },
      take: 10,
      select: { id: true, montantFcfa: true, nature: true, moyen: true, payeLe: true, restaurant: { select: { nom: true } }, abonnement: { select: { nomFormule: true } } },
    }),
  ]);
  return { repas: repas.map(({ corrections, ...r }) => ({ ...r, annule: corrections.length > 0 })), paiements };
}

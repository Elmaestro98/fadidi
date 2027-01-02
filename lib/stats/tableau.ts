import "server-only";
import { ModeRepas } from "@prisma/client";
import { compterAbonnes, listerExpirant } from "@/lib/abonnements/liste";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { ACTION_RYTHME } from "@/lib/scan/rythme";
import { comparerHeures, moyenneParJourSemaine, moyenneParJourServi, resumerPaiements, serieParJour, somme, tendanceSemaine } from "@/lib/stats/calculs";
import { lireStatsJournalieres } from "@/lib/stats/journalieres";

const JOURS_SURVEILLANCE = 7;
const NON_ANNULE = { corrections: { none: {} } } as const;

/** Repas non annulés par heure de la journée. */
async function repasParHeure(restaurantId: string, debut: Date, fin: Date) {
  return db.$queryRaw<{ heure: number; repas: number }[]>`
    SELECT extract(hour FROM r."dateHeure")::int AS heure, count(*)::int AS repas FROM "Repas" r
    WHERE r."restaurantId" = ${restaurantId} AND r."dateHeure" >= ${debut} AND r."dateHeure" < ${fin}
      AND NOT EXISTS (SELECT 1 FROM "Correction" c WHERE c."repasId" = r."id")
    GROUP BY 1 ORDER BY 1`;
}

/** Tout ce que montre le tableau de bord (F-40). Le restaurant vient de la session. */
export async function lireTableau(restaurantId: string) {
  const auj = aujourdhui();
  const demain = ajouterJours(auj, 1);
  const debut = ajouterJours(auj, -29);
  const debutMois = new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth(), 1));
  const paiementsDepuis = (depuis: Date) =>
    db.paiement
      .groupBy({ by: ["moyen", "nature"], where: { restaurantId, payeLe: { gte: depuis, lt: demain } }, _sum: { montantFcfa: true } })
      .then((lignes) => resumerPaiements(lignes.map((p) => ({ moyen: p.moyen, nature: p.nature, montant: p._sum.montantFcfa ?? 0 }))));

  // En deux vagues : tout lancer d'un coup demanderait plus de connexions que la réserve n'en contient.
  const [stats, heuresJour, heuresPassees, paiements, paiementsJour, ventesJour] = await Promise.all([
    lireStatsJournalieres(restaurantId, debut, auj),
    repasParHeure(restaurantId, auj, demain),
    repasParHeure(restaurantId, debut, auj),
    paiementsDepuis(debutMois),
    paiementsDepuis(auj),
    db.abonnement.count({ where: { restaurantId, repris: false, createdAt: { gte: auj, lt: demain } } }),
  ]);
  const [abonnes, expirant, derniers, surveillance] = await Promise.all([
    compterAbonnes(restaurantId),
    listerExpirant(restaurantId, 4),
    db.repas.findMany({
      where: { restaurantId, dateHeure: { gte: auj } },
      orderBy: { dateHeure: "desc" },
      take: 5,
      select: { id: true, dateHeure: true, mode: true, clientId: true, client: { select: { nom: true } }, serveur: { select: { nom: true } }, corrections: { select: { id: true }, take: 1 } },
    }),
    lireSurveillance(restaurantId, ajouterJours(auj, 1 - JOURS_SURVEILLANCE)),
  ]);

  const servisAujourdhui = somme(heuresJour.map((h) => h.repas));
  const serie = serieParJour(debut, auj, [
    ...stats.map((s) => ({ jour: s.jour, repas: s.repas, encaisse: s.encaissementsFcfa, ventes: s.nouveauxAbonnes })),
    { jour: auj, repas: servisAujourdhui, encaisse: paiementsJour.total, ventes: ventesJour },
  ]);
  // Aujourd'hui n'est pas fini : il ne compte ni dans les moyennes ni dans les tendances.
  const finis = serie.slice(0, -1);
  return {
    servisAujourdhui,
    serie,
    moyenne: moyenneParJourServi(finis),
    tendanceRepas: tendanceSemaine(finis.map((j) => j.repas)),
    tendanceEncaisse: tendanceSemaine(finis.map((j) => j.encaisse)),
    ventesSemaine: somme(serie.slice(-7).map((j) => j.ventes)),
    heures: comparerHeures(heuresJour, heuresPassees, finis.filter((j) => j.repas > 0).length),
    joursSemaine: moyenneParJourSemaine(finis),
    paiements,
    abonnes,
    expirant,
    derniers,
    surveillance,
  };
}

/** Validations sans téléphone, annulations et rythmes anormaux, par membre de l'équipe (cahier 5.5). */
async function lireSurveillance(restaurantId: string, depuis: Date) {
  const [manuels, annulations, rythmes] = await Promise.all([
    db.repas.groupBy({ by: ["serveurId"], where: { restaurantId, mode: ModeRepas.MANUEL, dateHeure: { gte: depuis }, ...NON_ANNULE }, _count: true }),
    db.correction.groupBy({ by: ["auteurId"], where: { restaurantId, repasId: { not: null }, createdAt: { gte: depuis } }, _count: true }),
    db.journalAudit.findMany({ where: { restaurantId, action: ACTION_RYTHME, createdAt: { gte: depuis } }, select: { cible: true } }),
  ]);
  const parPersonne = new Map<string, { manuels: number; annulations: number; rythmes: number }>();
  const ligne = (id: string) => {
    const l = parPersonne.get(id) ?? { manuels: 0, annulations: 0, rythmes: 0 };
    parPersonne.set(id, l);
    return l;
  };
  for (const m of manuels) ligne(m.serveurId).manuels = m._count;
  for (const a of annulations) ligne(a.auteurId).annulations = a._count;
  for (const r of rythmes) ligne(r.cible.replace("Utilisateur:", "")).rythmes++;
  if (parPersonne.size === 0) return [];

  const personnes = await db.utilisateur.findMany({ where: { id: { in: [...parPersonne.keys()] }, membres: { some: { restaurantId } } }, select: { id: true, nom: true } });
  return personnes
    .map((p) => ({ ...p, ...ligne(p.id) }))
    .sort((a, b) => b.rythmes - a.rythmes || b.annulations + b.manuels - (a.annulations + a.manuels))
    .slice(0, 5);
}

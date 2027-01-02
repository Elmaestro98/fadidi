import "server-only";
import { ajouterJours } from "@/lib/dates";
import { db } from "@/lib/db";

/** Un repas validé juste avant minuit peut encore être annulé 5 minutes : on attend un peu avant de figer le jour. */
const MARGE_MS = 10 * 60_000;

const CHAMPS = { jour: true, repas: true, encaissementsFcfa: true, nouveauxAbonnes: true, updatedAt: true } as const;

/**
 * Chiffres par jour avant aujourd'hui, lus dans StatJournaliere (une ligne par jour au lieu de milliers de repas).
 * Un jour absent, ou calculé avant sa fin, est recalculé ici : pas besoin de tâche de nuit, et un oubli se
 * répare tout seul.
 */
export async function lireStatsJournalieres(restaurantId: string, debut: Date, auj: Date) {
  const where = { restaurantId, jour: { gte: debut, lt: auj } };
  const lignes = await db.statJournaliere.findMany({ where, select: CHAMPS });
  const surs = new Set(lignes.filter((l) => l.updatedAt.getTime() >= ajouterJours(l.jour, 1).getTime() + MARGE_MS).map((l) => l.jour.getTime()));

  const aCalculer: string[] = [];
  for (let j = debut; j < auj; j = ajouterJours(j, 1)) if (!surs.has(j.getTime())) aCalculer.push(j.toISOString().slice(0, 10));
  if (aCalculer.length === 0) return lignes;

  await db.$executeRaw`
    INSERT INTO "StatJournaliere" ("id", "restaurantId", "jour", "repas", "encaissementsFcfa", "nouveauxAbonnes", "updatedAt")
    SELECT gen_random_uuid()::text, ${restaurantId}, j.d,
      (SELECT count(*)::int FROM "Repas" r
        WHERE r."restaurantId" = ${restaurantId} AND r."dateHeure" >= j.d AND r."dateHeure" < j.d + 1
        AND NOT EXISTS (SELECT 1 FROM "Correction" c WHERE c."repasId" = r."id")),
      (SELECT COALESCE(sum(CASE WHEN p."nature" = 'REMBOURSEMENT' THEN -p."montantFcfa" ELSE p."montantFcfa" END), 0)::int FROM "Paiement" p
        WHERE p."restaurantId" = ${restaurantId} AND p."payeLe" >= j.d AND p."payeLe" < j.d + 1),
      (SELECT count(*)::int FROM "Abonnement" a
        WHERE a."restaurantId" = ${restaurantId} AND a."createdAt" >= j.d AND a."createdAt" < j.d + 1 AND NOT a."repris"),
      now() AT TIME ZONE 'UTC'
    FROM (SELECT t::date AS d FROM unnest(${aCalculer}::text[]) AS t) j
    ON CONFLICT ("restaurantId", "jour") DO UPDATE SET
      "repas" = EXCLUDED."repas", "encaissementsFcfa" = EXCLUDED."encaissementsFcfa",
      "nouveauxAbonnes" = EXCLUDED."nouveauxAbonnes", "updatedAt" = EXCLUDED."updatedAt"`;
  return db.statJournaliere.findMany({ where, select: CHAMPS });
}

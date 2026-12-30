import "server-only";
import { Role } from "@prisma/client";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { PRIX_MENSUEL } from "@/lib/admin/offres";

/*
 * Lectures du super-admin, tous restaurants confondus (F-62, F-64) : des totaux et le journal, jamais les
 * fiches des clients. L'appelant doit d'abord passer par exigerSuperAdmin().
 */

const JOURS = 30;
export const ENTREES_PAR_PAGE = 40;

const debutDuMois = () => {
  const auj = aujourdhui();
  return new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth(), 1));
};

/** Repas du mois par restaurant, sans les repas annulés. */
async function repasDuMois() {
  const lignes = await db.repas.groupBy({ by: ["restaurantId"], where: { dateHeure: { gte: debutDuMois() }, corrections: { none: {} } }, _count: true });
  return new Map(lignes.map((l) => [l.restaurantId, l._count]));
}

/** Clients avec un abonnement en cours, par restaurant. */
async function abonnesActifs() {
  const lignes = await db.abonnement.groupBy({ by: ["restaurantId", "clientId"], where: { statut: "ACTIF", dateFin: { gte: aujourdhui() } } });
  const total = new Map<string, number>();
  for (const { restaurantId } of lignes) total.set(restaurantId, (total.get(restaurantId) ?? 0) + 1);
  return total;
}

export async function listerRestaurants() {
  const [restaurants, repas, abonnes] = await Promise.all([
    db.restaurant.findMany({
      orderBy: { nom: "asc" },
      select: { id: true, nom: true, offre: true, statut: true, membres: { where: { role: Role.GERANT, actif: true }, select: { utilisateur: { select: { nom: true } } } } },
    }),
    repasDuMois(),
    abonnesActifs(),
  ]);
  return restaurants.map(({ membres, ...r }) => ({ ...r, gerants: membres.map((m) => m.utilisateur.nom), repasMois: repas.get(r.id) ?? 0, abonnes: abonnes.get(r.id) ?? 0 }));
}

export async function lireRestaurant(id: string) {
  const [restaurant, repas, abonnes] = await Promise.all([
    db.restaurant.findUnique({
      where: { id },
      select: {
        id: true, nom: true, offre: true, statut: true, createdAt: true,
        membres: { where: { role: Role.GERANT, actif: true }, orderBy: { createdAt: "asc" }, select: { id: true, utilisateur: { select: { nom: true, email: true } } } },
      },
    }),
    repasDuMois(),
    abonnesActifs(),
  ]);
  return restaurant && { ...restaurant, repasMois: repas.get(id) ?? 0, abonnes: abonnes.get(id) ?? 0 };
}

export async function lireVueGlobale() {
  const auj = aujourdhui();
  const debut = ajouterJours(auj, 1 - JOURS);
  const [restaurants, parJour] = await Promise.all([
    listerRestaurants(),
    db.$queryRaw<{ jour: string; repas: number }[]>`
      SELECT to_char(r."dateHeure", 'YYYY-MM-DD') AS jour, count(*)::int AS repas FROM "Repas" r
      WHERE r."dateHeure" >= CAST(${debut.toISOString().slice(0, 10)}::text AS date)
        AND NOT EXISTS (SELECT 1 FROM "Correction" c WHERE c."repasId" = r."id")
      GROUP BY 1`,
  ]);
  const repas = new Map(parJour.map((l) => [l.jour, l.repas]));
  const serie = Array.from({ length: JOURS }, (_, i) => {
    const jour = ajouterJours(debut, i);
    return { jour, repas: repas.get(jour.toISOString().slice(0, 10)) ?? 0 };
  });
  const actifs = restaurants.filter((r) => r.statut === "ACTIF");
  return {
    serie,
    actifs: actifs.length,
    suspendus: restaurants.length - actifs.length,
    repasMois: restaurants.reduce((n, r) => n + r.repasMois, 0),
    /** Ce que les offres actives rapportent par mois : une estimation, la facturation arrive en V3. */
    revenuMensuel: actifs.reduce((n, r) => n + PRIX_MENSUEL[r.offre], 0),
    classement: restaurants.toSorted((a, b) => b.repasMois - a.repasMois).slice(0, 5),
  };
}

/** Page du journal d'audit, la plus récente d'abord. Une ligne de plus dit s'il y a une suite. */
export async function lireJournal(restaurantId: string | null, page: number, parPage = ENTREES_PAR_PAGE) {
  const lignes = await db.journalAudit.findMany({
    where: restaurantId ? { restaurantId } : {},
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * parPage,
    take: parPage + 1,
    select: { id: true, action: true, avant: true, apres: true, createdAt: true, restaurant: { select: { nom: true } }, auteur: { select: { nom: true } } },
  });
  return { entrees: lignes.slice(0, parPage), suite: lignes.length > parPage };
}
export type EntreeJournal = Awaited<ReturnType<typeof lireJournal>>["entrees"][number];

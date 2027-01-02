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

/** Dernier repas servi par restaurant, sans les repas annulés. */
async function derniersRepas() {
  const lignes = await db.repas.groupBy({ by: ["restaurantId"], where: { corrections: { none: {} } }, _max: { dateHeure: true } });
  return new Map(lignes.map((l) => [l.restaurantId, l._max.dateHeure]));
}

/** Repas de chaque jour sur 30 jours, pour un restaurant ou pour tous (null). */
async function lireSerie(restaurantId: string | null) {
  const debut = ajouterJours(aujourdhui(), 1 - JOURS);
  const parJour = await db.$queryRaw<{ jour: string; repas: number }[]>`
    SELECT to_char(r."dateHeure", 'YYYY-MM-DD') AS jour, count(*)::int AS repas FROM "Repas" r
    WHERE r."dateHeure" >= CAST(${debut.toISOString().slice(0, 10)}::text AS date)
      AND (${restaurantId}::text IS NULL OR r."restaurantId" = ${restaurantId}::text)
      AND NOT EXISTS (SELECT 1 FROM "Correction" c WHERE c."repasId" = r."id")
    GROUP BY 1`;
  const repas = new Map(parJour.map((l) => [l.jour, l.repas]));
  return Array.from({ length: JOURS }, (_, i) => {
    const jour = ajouterJours(debut, i);
    return { jour, repas: repas.get(jour.toISOString().slice(0, 10)) ?? 0 };
  });
}

/** Paiements reçus des restaurants depuis le début du mois, sans ceux annulés. */
export async function lireEncaisseDuMois() {
  const { _sum } = await db.paiementSaas.aggregate({ where: { annuleLe: null, recuLe: { gte: debutDuMois() } }, _sum: { montantFcfa: true } });
  return _sum.montantFcfa ?? 0;
}

/** Clients avec un abonnement en cours, par restaurant. */
async function abonnesActifs() {
  const lignes = await db.abonnement.groupBy({ by: ["restaurantId", "clientId"], where: { statut: "ACTIF", dateFin: { gte: aujourdhui() } } });
  const total = new Map<string, number>();
  for (const { restaurantId } of lignes) total.set(restaurantId, (total.get(restaurantId) ?? 0) + 1);
  return total;
}

export async function listerRestaurants() {
  const [restaurants, repas, abonnes, derniers] = await Promise.all([
    db.restaurant.findMany({
      orderBy: { nom: "asc" },
      select: { id: true, nom: true, adresse: true, offre: true, statut: true, createdAt: true, essaiJusquau: true,
        paiementsSaas: { where: { annuleLe: null }, orderBy: { fin: "desc" }, take: 1, select: { fin: true } },
        notes: { where: { regleeLe: null, rappelLe: { lte: aujourdhui() } }, take: 1, select: { id: true } },
        membres: { where: { role: Role.GERANT, actif: true }, select: { utilisateur: { select: { nom: true } } } },
      },
    }),
    repasDuMois(),
    abonnesActifs(),
    derniersRepas(),
  ]);
  return restaurants.map(({ membres, paiementsSaas, notes, ...r }) => ({ ...r, aRappeler: notes.length > 0, payeJusquau: paiementsSaas.at(0)?.fin ?? null, gerants: membres.map((m) => m.utilisateur.nom), repasMois: repas.get(r.id) ?? 0, abonnes: abonnes.get(r.id) ?? 0, dernierRepas: derniers.get(r.id) ?? null }));
}

export async function lireRestaurant(id: string) {
  const [restaurant, repas, abonnes, serie, equipe] = await Promise.all([
    db.restaurant.findUnique({
      where: { id },
      select: {
        id: true, nom: true, adresse: true, offre: true, statut: true, createdAt: true, essaiJusquau: true, contactNom: true, contactTelephone: true,
        notes: { orderBy: { createdAt: "desc" }, take: 50, select: { id: true, texte: true, rappelLe: true, regleeLe: true, createdAt: true } },
        _count: { select: { formules: true, abonnements: true } },
        repas: { take: 1, select: { id: true } },
        paiementsSaas: {
          orderBy: { debut: "desc" },
          take: 24,
          select: { id: true, offre: true, montantFcfa: true, moyen: true, reference: true, recuLe: true, debut: true, fin: true, annuleLe: true, motifAnnulation: true },
        },
        membres: { where: { role: Role.GERANT, actif: true }, orderBy: { createdAt: "asc" }, select: { id: true, utilisateur: { select: { nom: true, email: true } } } },
      },
    }),
    repasDuMois(),
    abonnesActifs(),
    lireSerie(id),
    db.membre.count({ where: { restaurantId: id, actif: true, role: { in: [Role.SERVEUR, Role.CUISINE] } } }),
  ]);
  if (!restaurant) return null;
  const { _count, repas: premierRepas, ...fiche } = restaurant;
  /** Ce qu'un nouveau restaurant doit faire, dans l'ordre, pour servir son premier repas. */
  const demarrage = [
    { cle: "formule", fait: _count.formules > 0 },
    { cle: "equipe", fait: equipe > 0 },
    { cle: "vente", fait: _count.abonnements > 0 },
    { cle: "repas", fait: premierRepas.length > 0 },
  ] as const;
  return { ...fiche, demarrage, serie, equipe, repasMois: repas.get(id) ?? 0, abonnes: abonnes.get(id) ?? 0 };
}
export type FicheRestaurant = NonNullable<Awaited<ReturnType<typeof lireRestaurant>>>;

export async function lireVueGlobale() {
  const [restaurants, serie, encaisse] = await Promise.all([listerRestaurants(), lireSerie(null), lireEncaisseDuMois()]);
  const actifs = restaurants.filter((r) => r.statut === "ACTIF");
  return {
    serie,
    actifs: actifs.length,
    suspendus: restaurants.length - actifs.length,
    repasMois: restaurants.reduce((n, r) => n + r.repasMois, 0),
    /** Reçu ce mois-ci, d'après les paiements notés. */
    encaisse,
    /** Ce que les offres actives rapportent par mois, si tous paient. */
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

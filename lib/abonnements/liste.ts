import "server-only";
import { Prisma, Role, StatutAbonnement } from "@prisma/client";
import { db } from "@/lib/db";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { lireDettes } from "@/lib/abonnements/encaissement";
import { couvrant, pausesDu } from "@/lib/abonnements/pause-regles";
import { lirePhotosClients } from "@/lib/abonnements/photo-client";
import { correspond } from "@/lib/abonnements/recherche";
import { abonnementCourant, statutReel } from "@/lib/abonnements/statut";

/** Valeurs du paramètre ?filter= (F-43). « ended » : clients sans abonnement en cours ; « removed » : clients retirés par le gérant ; « owing » : pas fini de payer. */
export const FILTRES = ["all", "active", "expiring", "paused", "owing", "inactive", "ended", "removed"] as const;
export type Filtre = (typeof FILTRES)[number];

const JOURS_EXPIRE_BIENTOT = 7;
const JOURS_INACTIF = 10;
export const PAR_PAGE = 50;

/** Abonnement réellement en cours : actif ET pas encore arrivé à sa date de fin. */
export function enCours(restaurantId: string): Prisma.AbonnementWhereInput {
  return { restaurantId, statut: StatutAbonnement.ACTIF, dateFin: { gte: aujourdhui() } };
}

function condition(restaurantId: string, filtre: Filtre): Prisma.UtilisateurWhereInput {
  const actif = enCours(restaurantId);
  const auj = aujourdhui();
  switch (filtre) {
    case "all":
    // Filtré après la lecture : le reste à payer se calcule.
    case "owing":
    case "removed":
      return {};
    case "active":
      return { abonnements: { some: actif } };
    case "expiring":
      // Pas ceux qui ont déjà renouvelé : aucun abonnement en cours ne doit aller au-delà de 7 jours.
      return {
        AND: [{ abonnements: { some: actif } }, { abonnements: { none: { ...actif, dateFin: { gt: ajouterJours(auj, JOURS_EXPIRE_BIENTOT) } } } }],
      };
    case "paused":
      return { abonnements: { some: { ...actif, pauses: { some: couvrant(auj) } } } };
    case "inactive": {
      const limite = ajouterJours(auj, -JOURS_INACTIF);
      // Abonné depuis au moins 10 jours, mais aucun repas depuis, sans avoir été en pause : à relancer.
      return { abonnements: { some: { ...actif, dateDebut: { lte: limite }, pauses: { none: { annuleeLe: null, dateFin: { gte: limite }, dateDebut: { lte: auj } } } } }, repas: { none: { restaurantId, dateHeure: { gte: limite } } } };
    }
    case "ended":
      return { abonnements: { none: actif } };
  }
}

/** Page de la liste des abonnés d'un restaurant. */
export async function listerAbonnes(restaurantId: string, { filtre, recherche, page }: { filtre: Filtre; recherche: string; page: number }) {
  const membres = { some: { restaurantId, role: Role.CLIENT, actif: filtre !== "removed" } };
  const [tous, nbActifs, dettes] = await Promise.all([
    // Lecture légère de tous les noms : la recherche ignore les accents, ce que la base ne fait pas seule.
    db.utilisateur.findMany({ where: { membres, ...condition(restaurantId, filtre) }, select: { id: true, nom: true, telephone: true, telephone2: true } }),
    db.utilisateur.count({ where: { membres: clientsDe(restaurantId), ...condition(restaurantId, "active") } }),
    lireDettes(restaurantId),
  ]);

  const trouves = tous.filter((c) => (filtre !== "owing" || dettes.has(c.id)) && correspond(c, recherche)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const nbPages = Math.max(1, Math.ceil(trouves.length / PAR_PAGE));
  const pageReelle = Math.min(Math.max(1, page), nbPages);
  const visibles = trouves.slice((pageReelle - 1) * PAR_PAGE, pageReelle * PAR_PAGE);

  const ids = visibles.map((c) => c.id);
  const [abonnements, photos] = await Promise.all([
    db.abonnement.findMany({
      where: { restaurantId, clientId: { in: ids } },
      select: { id: true, clientId: true, nomFormule: true, nombreRepas: true, repasRestants: true, statut: true, dateDebut: true, dateFin: true, pauses: pausesDu(aujourdhui()) },
    }),
    lirePhotosClients(restaurantId, ids),
  ]);

  return {
    nbActifs,
    total: trouves.length,
    /** FCFA encore dus par les clients trouvés, toutes pages confondues. */
    du: trouves.reduce((n, c) => n + (dettes.get(c.id) ?? 0), 0),
    page: pageReelle,
    nbPages,
    lignes: visibles.map((client) => {
      const courant = abonnementCourant(abonnements.filter((a) => a.clientId === client.id));
      return { ...client, du: dettes.get(client.id) ?? 0, photo: photos.get(client.id) ?? null, abonnement: courant && { ...courant, statut: statutReel(courant), expireBientot: courant.dateFin <= ajouterJours(aujourdhui(), JOURS_EXPIRE_BIENTOT) } };
    }),
  };
}

const clientsDe = (restaurantId: string) => ({ some: { restaurantId, role: Role.CLIENT, actif: true } });

/** Chiffres du tableau de bord : mêmes règles que les filtres de la liste, donc mêmes nombres. */
export async function compterAbonnes(restaurantId: string) {
  const compter = (filtre: Filtre) => db.utilisateur.count({ where: { membres: clientsDe(restaurantId), ...condition(restaurantId, filtre) } });
  const [actifs, expirant] = await Promise.all([compter("active"), compter("expiring")]);
  return { actifs, expirant };
}

/** Les abonnements qui expirent en premier, sans ceux qui ont déjà renouvelé. */
export async function listerExpirant(restaurantId: string, nombre: number) {
  const lignes = await db.abonnement.findMany({
    where: { ...enCours(restaurantId), client: { membres: clientsDe(restaurantId), ...condition(restaurantId, "expiring") } },
    orderBy: { dateFin: "asc" },
    // Un client peut avoir deux abonnements en cours : on en lit plus, puis un seul par client.
    take: nombre * 3,
    select: { id: true, repasRestants: true, dateFin: true, client: { select: { id: true, nom: true } } },
  });
  return [...new Map(lignes.toReversed().map((a) => [a.client.id, a])).values()].reverse().slice(0, nombre);
}

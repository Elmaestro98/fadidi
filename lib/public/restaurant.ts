import "server-only";
import type { SourceVisite } from "@prisma/client";
import { cache } from "react";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { lireFermeturesMenu, lireMenusClient } from "@/lib/menu/service";
import { JOURS_AVANCE } from "@/lib/menu/validation";
import type { HorairesPublics } from "@/lib/public/regles";
import { dansPeriode } from "@/lib/ramadan/regles";
import { lirePeriodeOuverte } from "@/lib/ramadan/service";
import { HORAIRES_PROPOSES, lireHoraires } from "@/lib/restaurant/profil";

/*
 * Page publique d'un restaurant. Seule exception à la règle absolue 1 : sans session, le restaurant vient de
 * l'adresse. Ce fichier ne lit donc que ce qui est déjà affiché en vitrine, et seulement si le gérant a mis sa
 * page en ligne. Ne jamais y ajouter une donnée sur un client, un paiement ou l'équipe.
 */

/** Le restaurant de cette adresse, ou null : inconnu, suspendu, ou page pas en ligne (le visiteur ne sait pas lequel). */
export const lireRestaurantPublic = cache(async (slug: string) =>
  db.restaurant.findFirst({
    where: { slug, pagePublique: true, statut: "ACTIF" },
    select: { id: true, slug: true, nom: true, adresse: true, whatsapp: true, horaires: true, logoUrl: true },
  }),
);
type RestaurantPublic = NonNullable<Awaited<ReturnType<typeof lireRestaurantPublic>>>;

/** Les fermetures sont annoncées autant de jours à l'avance. */
const JOURS_FERMETURES = 14;

/** Formules en vente, menus publiés, horaires et fermetures annoncées. */
export const lireVitrine = cache(async ({ id, horaires }: RestaurantPublic) => {
  const auj = aujourdhui();
  const [formules, menus, fermetures, periodeOuverte] = await Promise.all([
    db.formule.findMany({
      where: { restaurantId: id, archiveeLe: null },
      orderBy: { prixFcfa: "asc" },
      select: { id: true, nom: true, prixFcfa: true, nombreRepas: true, dureeJours: true, maxParJour: true, creneaux: true },
    }),
    lireMenusClient(id, auj, ajouterJours(auj, JOURS_AVANCE)),
    lireFermeturesMenu(id, auj, ajouterJours(auj, JOURS_FERMETURES)),
    lirePeriodeOuverte(id),
  ]);
  const habituels: HorairesPublics = lireHoraires(horaires) ?? HORAIRES_PROPOSES;
  const periode = dansPeriode(periodeOuverte, auj) ? periodeOuverte : null;
  return {
    formules,
    // Le nombre de clients qui ont choisi un plat ne regarde que le restaurant.
    menus: menus.map((m) => ({ id: m.id, jour: m.jour, creneau: m.creneau, plats: m.plats.map(({ id, epuise, plat }) => ({ id, epuise, plat })) })),
    horaires: (periode?.horaires ?? habituels) as HorairesPublics,
    /** Ramadan en cours aujourd'hui, sinon null. */
    periode,
    /** En cours ou à venir : pour nommer les menus des prochains jours. */
    periodeOuverte,
    /** Dates et services seulement : le motif ne regarde que le restaurant et ses abonnés. */
    fermetures: fermetures.sort((a, b) => a.dateDebut.getTime() - b.dateDebut.getTime()),
  };
});

/** Ajoute une visite au jour. Le nombre seulement : rien sur le visiteur. */
export async function ajouterVisite(restaurantId: string, source: SourceVisite) {
  const jour = aujourdhui();
  await db.visitePage.upsert({
    where: { restaurantId_jour_source: { restaurantId, jour, source } },
    create: { restaurantId, jour, source, nombre: 1 },
    update: { nombre: { increment: 1 } },
  });
}

export const JOURS_VISITES = 30;

/** Visites des 30 derniers jours, pour le gérant. Le restaurant vient ici de la session. */
export async function lireVisites(restaurantId: string): Promise<{ total: number; image: number }> {
  const lignes = await db.visitePage.groupBy({ by: ["source"], where: { restaurantId, jour: { gt: ajouterJours(aujourdhui(), -JOURS_VISITES) } }, _sum: { nombre: true } });
  const de = (source: SourceVisite) => lignes.find((l) => l.source === source)?._sum.nombre ?? 0;
  return { total: de("LIEN") + de("IMAGE"), image: de("IMAGE") };
}

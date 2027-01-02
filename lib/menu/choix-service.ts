import "server-only";
import { Prisma, type Creneau } from "@prisma/client";
import { ajouterJours, aujourdhui, memeJour } from "@/lib/dates";
import { db } from "@/lib/db";
import { limitePassee, lireLimites, refusChoix, type Limites, type RefusChoix } from "@/lib/menu/choix";
import { estFerme, lireFermeturesMenu } from "@/lib/menu/service";
import { JOURS_AVANCE } from "@/lib/menu/validation";
import { menusServis } from "@/lib/ramadan/regles";
import { lirePeriodeDuJour } from "@/lib/ramadan/service";

/** Ce qu'il faut savoir d'un client pour lui permettre de choisir, dans UN de ses restaurants. */
export async function lireSituation(clientId: string, restaurantId: string) {
  const auj = aujourdhui();
  const [abonnements, repas, choix, periode] = await Promise.all([
    db.abonnement.findMany({
      where: { clientId, restaurantId, statut: "ACTIF", dateFin: { gte: auj } },
      select: { statut: true, dateDebut: true, dateFin: true, creneaux: true, maxParJour: true, repasRestants: true, pauses: { where: { annuleeLe: null, dateFin: { gte: auj } }, select: { dateDebut: true, dateFin: true } } },
    }),
    db.repas.findMany({ where: { clientId, restaurantId, dateHeure: { gte: auj, lt: ajouterJours(auj, 1) }, corrections: { none: {} } }, select: { creneau: true } }),
    db.choixPlat.findMany({ where: { clientId, restaurantId, menu: { jour: { gte: auj } } }, select: { platDuMenuId: true, menuId: true, menu: { select: { jour: true, creneau: true } } } }),
    lirePeriodeDuJour(restaurantId, auj),
  ]);
  const servis = repas.map((r) => r.creneau);
  return {
    abonnements,
    // Pendant le Ramadan, un repas pris le soir peut être celui du menu de midi.
    servis: periode ? menusServis(servis, choix.filter((c) => memeJour(c.menu.jour, auj)).map((c) => c.menu.creneau)) : servis,
    choix: choix.map(({ menu, ...c }) => ({ ...c, ...menu })),
    aujourdhui: auj,
  };
}

export type ResultatChoix = { ok: true; restaurantId: string } | { ok: false; raison: RefusChoix | "introuvable" | "platEpuise" | "ferme" };

/** Enregistre ou change le plat d'un service. `restaurantIds` : les restaurants du client, lus dans sa session. */
export async function choisir(clientId: string, restaurantIds: string[], platDuMenuId: string): Promise<ResultatChoix> {
  const auj = aujourdhui();
  const plat = await db.platDuMenu.findFirst({
    where: { id: platDuMenuId, restaurantId: { in: restaurantIds }, menu: { jour: { gte: auj, lte: ajouterJours(auj, JOURS_AVANCE) } } },
    select: { id: true, epuise: true, menuId: true, restaurantId: true, menu: { select: { jour: true, creneau: true } }, restaurant: { select: { limitesChoix: true } } },
  });
  if (!plat) return { ok: false, raison: "introuvable" };
  if (plat.epuise) return { ok: false, raison: "platEpuise" };
  const { restaurantId, menuId, menu } = plat;
  const [situation, fermetures] = await Promise.all([lireSituation(clientId, restaurantId), lireFermeturesMenu(restaurantId, menu.jour, menu.jour)]);
  if (estFerme(fermetures, menu.jour, menu.creneau)) return { ok: false, raison: "ferme" };
  const raison = refusChoix(menu, situation, lireLimites(plat.restaurant.limitesChoix), new Date());
  if (raison) return { ok: false, raison };

  try {
    await db.choixPlat.upsert({
      where: { menuId_clientId: { menuId, clientId } },
      update: { platDuMenuId },
      create: { restaurantId, menuId, clientId, platDuMenuId },
    });
    return { ok: true, restaurantId };
  } catch (erreur) {
    // Plat retiré du menu à l'instant (P2003), ou double appui sur le bouton (P2002) : le client voit la page à jour.
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && (erreur.code === "P2003" || erreur.code === "P2002")) return { ok: false, raison: "introuvable" };
    throw erreur;
  }
}

/** Annule le choix de ce client pour ce menu, avant l'heure limite. Ce n'est qu'une intention : la ligne peut partir. */
export async function annulerChoix(clientId: string, menuId: string): Promise<ResultatChoix> {
  const choix = await db.choixPlat.findUnique({
    where: { menuId_clientId: { menuId, clientId } },
    select: { id: true, restaurantId: true, menu: { select: { jour: true, creneau: true } }, restaurant: { select: { limitesChoix: true } } },
  });
  if (!choix) return { ok: false, raison: "introuvable" };
  if (limitePassee(choix.menu.jour, choix.menu.creneau, lireLimites(choix.restaurant.limitesChoix), new Date())) return { ok: false, raison: "tropTard" };
  await db.choixPlat.deleteMany({ where: { id: choix.id, clientId } });
  return { ok: true, restaurantId: choix.restaurantId };
}

/** Plats choisis par ce client pour ce jour, un par service au plus : montrés au serveur après le scan. */
export async function lireChoixDuJour(restaurantId: string, clientId: string, jour: Date): Promise<{ creneau: Creneau; plat: string }[]> {
  const choix = await db.choixPlat.findMany({
    where: { restaurantId, clientId, menu: { jour } },
    select: { menu: { select: { creneau: true } }, platDuMenu: { select: { plat: { select: { nom: true } } } } },
  });
  return choix.map((c) => ({ creneau: c.menu.creneau, plat: c.platDuMenu.plat.nom }));
}

export async function enregistrerLimites(restaurantId: string, limites: Limites) {
  await db.restaurant.update({ where: { id: restaurantId }, data: { limitesChoix: limites } });
}

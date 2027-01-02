import "server-only";
import { Role, StatutAbonnement, type Creneau, type Restaurant } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { couvrant } from "@/lib/abonnements/pause-regles";
import { ajouterJours, aujourdhui, memeJour } from "@/lib/dates";
import { db } from "@/lib/db";
import { limitePassee, lireLimites } from "@/lib/menu/choix";
import { estFerme, lireFermeturesMenu, lireMenus, trouverMenu } from "@/lib/menu/service";
import { estServi } from "@/lib/menu/validation";
import { envoyer, PUSH_ACTIF } from "@/lib/notifications/envoi";
import { resumerPlats, serviceTermine } from "@/lib/notifications/regles";
import { lirePeriodeDuJour } from "@/lib/ramadan/service";
import { lireHoraires } from "@/lib/restaurant/profil";

/*
 * « Prévenir mes abonnés » : le gérant annonce lui-même un menu, une seule fois par service. Le restaurant vient
 * de sa session.
 */
type Service = { jour: Date; creneau: Creneau };
export type RefusAnnonce = "jour" | "vide" | "ferme" | "termine" | "dejaFaite" | "personne";
export type Annonce = { ok: true; menuId: string; titre: string; corps: string; clients: string[] } | { ok: false; raison: RefusAnnonce };

/** Abonnés qui peuvent manger à ce service, joignables, et qui n'ont pas déjà choisi leur plat. */
export async function lireDestinataires(restaurantId: string, menuId: string, { jour, creneau }: Service): Promise<string[]> {
  const abonnements = await db.abonnement.findMany({
    where: {
      restaurantId,
      statut: StatutAbonnement.ACTIF,
      dateDebut: { lte: jour },
      dateFin: { gte: jour },
      creneaux: { has: creneau },
      pauses: { none: couvrant(jour) },
      OR: [{ repasRestants: null }, { repasRestants: { gt: 0 } }],
      client: { membres: { some: { restaurantId, role: Role.CLIENT, actif: true } }, abonnementsPush: { some: PUSH_ACTIF }, choixPlats: { none: { menuId } } },
    },
    distinct: ["clientId"],
    select: { clientId: true },
  });
  return abonnements.map((a) => a.clientId);
}

/** Prépare le message et la liste des abonnés, sans rien envoyer. */
export async function preparerAnnonce(restaurant: Restaurant, service: Service, maintenant: Date): Promise<Annonce> {
  const { jour, creneau } = service;
  const auj = aujourdhui();
  if (jour < auj || jour > ajouterJours(auj, 1)) return { ok: false, raison: "jour" };
  const [menus, fermetures, periode] = await Promise.all([lireMenus(restaurant.id, jour, jour), lireFermeturesMenu(restaurant.id, jour, jour), lirePeriodeDuJour(restaurant.id, jour)]);
  const horaires = lireHoraires(restaurant.horaires);
  if (!estServi(horaires, creneau, jour) || estFerme(fermetures, jour, creneau)) return { ok: false, raison: "ferme" };
  const menu = trouverMenu(menus, jour, creneau);
  const plats = menu?.plats.filter((p) => !p.epuise).map((p) => p.plat.nom) ?? [];
  if (!menu || plats.length === 0) return { ok: false, raison: "vide" };
  if (menu.annonceLe) return { ok: false, raison: "dejaFaite" };
  // Pendant le Ramadan, le repas de midi se prend aussi le soir.
  const fin = periode ? periode.horaires.SOIR.fin : horaires?.[creneau]?.fin;
  if (fin && serviceTermine(jour, fin, maintenant)) return { ok: false, raison: "termine" };
  const clients = await lireDestinataires(restaurant.id, menu.id, service);
  if (clients.length === 0) return { ok: false, raison: "personne" };

  const t = await getTranslations("notifications.menu");
  const tService = await getTranslations(`menu.${periode ? "creneauxRamadan" : "creneaux"}`);
  const limites = lireLimites(restaurant.limitesChoix);
  const { noms, autres } = resumerPlats(plats);
  const auMenu = t("plats", { noms: noms.join(", "), n: autres });
  const demain = !memeJour(jour, auj);
  return {
    ok: true,
    menuId: menu.id,
    clients,
    titre: t(demain ? "titreDemain" : "titre", { restaurant: restaurant.nom, service: tService(creneau) }),
    corps: limitePassee(jour, creneau, limites, maintenant) ? auMenu : `${auMenu} ${t(demain ? "choisirDemain" : "choisir", { heure: limites[creneau] })}`,
  };
}

/** Envoie l'annonce. Renvoie le nombre de téléphones prévenus, ou la raison du refus. */
export async function annoncerMenu(restaurant: Restaurant, service: Service, maintenant: Date): Promise<{ ok: true; acceptes: number } | { ok: false; raison: RefusAnnonce | "echec" }> {
  const annonce = await preparerAnnonce(restaurant, service, maintenant);
  if (!annonce.ok) return annonce;
  const { menuId, clients, titre, corps } = annonce;
  // La condition dans le `where` : un double appui, ou deux gérants, n'envoient qu'une fois.
  const { count } = await db.menuDuJour.updateMany({ where: { id: menuId, restaurantId: restaurant.id, annonceLe: null }, data: { annonceLe: maintenant } });
  if (count === 0) return { ok: false, raison: "dejaFaite" };
  const message = { titre, corps, page: `/home?restaurant=${encodeURIComponent(restaurant.slug)}`, sujet: `menu:${menuId}` };
  const acceptes = await envoyer(clients.map((utilisateurId) => ({ utilisateurId, message }))).catch(() => 0);
  if (acceptes > 0) return { ok: true, acceptes };
  // Personne n'a rien reçu : le gérant pourra réessayer.
  await db.menuDuJour.updateMany({ where: { id: menuId, restaurantId: restaurant.id }, data: { annonceLe: null } });
  return { ok: false, raison: "echec" };
}

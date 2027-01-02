import "server-only";
import { StatutFermeture, type Creneau } from "@prisma/client";
import { aujourdhui, memeJour } from "@/lib/dates";
import { db } from "@/lib/db";

/*
 * Plats et menus du jour (F-49). Le restaurant vient toujours de la session (règle absolue 1).
 * Un menu n'a aucun effet sur les repas : seul le scan décompte (règle absolue 3).
 */

/** Plats que le gérant peut mettre au menu. */
export async function lirePlats(restaurantId: string) {
  const plats = await db.plat.findMany({ where: { restaurantId, archiveLe: null }, select: { id: true, nom: true, description: true, photoCle: true } });
  return plats.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/** Créneaux fermés entre deux jours inclus (F-51). */
export async function lireFermeturesMenu(restaurantId: string, debut: Date, fin: Date) {
  return db.fermeture.findMany({
    where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateDebut: { lte: fin }, dateFin: { gte: debut } },
    select: { dateDebut: true, dateFin: true, creneaux: true },
  });
}
type FermetureMenu = Awaited<ReturnType<typeof lireFermeturesMenu>>[number];

export const estFerme = (fermetures: FermetureMenu[], jour: Date, creneau: Creneau) =>
  fermetures.some((f) => f.dateDebut <= jour && f.dateFin >= jour && f.creneaux.includes(creneau));

/** Menus entre deux jours inclus, sans ceux qui n'ont aucun plat. */
export async function lireMenus(restaurantId: string, debut: Date, fin: Date) {
  const menus = await db.menuDuJour.findMany({
    where: { restaurantId, jour: { gte: debut, lte: fin }, plats: { some: {} } },
    orderBy: [{ jour: "asc" }, { creneau: "asc" }],
    select: { id: true, jour: true, creneau: true, annonceLe: true, plats: { select: { id: true, epuise: true, _count: { select: { choix: true } }, plat: { select: { id: true, nom: true, description: true, photoCle: true } } } } },
  });
  return menus.map((m) => ({ ...m, plats: m.plats.sort((a, b) => a.plat.nom.localeCompare(b.plat.nom, "fr")) }));
}

/** Menus montrés au client : ceux des services fermés sont cachés. */
export async function lireMenusClient(restaurantId: string, debut: Date, fin: Date) {
  const [menus, fermetures] = await Promise.all([lireMenus(restaurantId, debut, fin), lireFermeturesMenu(restaurantId, debut, fin)]);
  return menus.filter((m) => !estFerme(fermetures, m.jour, m.creneau));
}

/** Plats du dernier menu de ce service avant ce jour, sans ceux retirés depuis : pour le reprendre en un geste. */
export async function lirePlatsPrecedents(restaurantId: string, jour: Date, creneau: Creneau): Promise<string[]> {
  const menu = await db.menuDuJour.findFirst({
    where: { restaurantId, creneau, jour: { lt: jour }, plats: { some: { plat: { archiveLe: null } } } },
    orderBy: { jour: "desc" },
    select: { plats: { where: { plat: { archiveLe: null } }, select: { platId: true } } },
  });
  return menu?.plats.map((p) => p.platId) ?? [];
}

/** Photo actuelle d'un plat du restaurant : à effacer du stockage une fois remplacée. */
export async function lirePhotoDuPlat(restaurantId: string, id: string): Promise<string | null> {
  return (await db.plat.findFirst({ where: { id, restaurantId }, select: { photoCle: true } }))?.photoCle ?? null;
}

/** Identifiant du plat actif qui porte ce nom : il n'y en a qu'un par restaurant. */
export async function trouverPlat(restaurantId: string, nom: string): Promise<string | null> {
  return (await db.plat.findFirst({ where: { restaurantId, archiveLe: null, nom }, select: { id: true } }))?.id ?? null;
}

type SaisiePlat = {
  nom: string;
  description: string | null;
  /** Absent : la photo ne change pas. Null : elle est retirée. */
  photoCle?: string | null;
};

/** Crée un plat (id null) ou le corrige. « existe » : un autre plat de la liste porte déjà ce nom. */
export async function enregistrerPlat(restaurantId: string, id: string | null, plat: SaisiePlat): Promise<"ok" | "existe" | "introuvable"> {
  const memeNom = await db.plat.count({ where: { restaurantId, archiveLe: null, nom: { equals: plat.nom, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (memeNom > 0) return "existe";
  if (id === null) {
    await db.plat.create({ data: { ...plat, restaurantId } });
    return "ok";
  }
  const { count } = await db.plat.updateMany({ where: { id, restaurantId, archiveLe: null }, data: plat });
  return count === 1 ? "ok" : "introuvable";
}

/** Retire un plat de la liste, et des menus d'aujourd'hui et à venir. Les anciens menus le gardent. */
export async function retirerPlat(restaurantId: string, id: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.plat.updateMany({ where: { id, restaurantId, archiveLe: null }, data: { archiveLe: new Date() } });
    if (count === 0) return false;
    await tx.platDuMenu.deleteMany({ where: { restaurantId, platId: id, menu: { jour: { gte: aujourdhui() } } } });
    return true;
  });
}

type SaisieMenu = { restaurantId: string; jour: Date; creneau: Creneau; platIds: string[] };

/** Remplace les plats d'un menu. Un plat déjà présent garde son état « épuisé ». */
export async function enregistrerMenu({ restaurantId, jour, creneau, platIds }: SaisieMenu): Promise<"ok" | "platRetire" | "ferme"> {
  if (estFerme(await lireFermeturesMenu(restaurantId, jour, jour), jour, creneau)) return "ferme";
  return db.$transaction(async (tx) => {
    // Chaque plat coché doit être un plat actif de CE restaurant.
    if ((await tx.plat.count({ where: { id: { in: platIds }, restaurantId, archiveLe: null } })) !== platIds.length) return "platRetire";
    const { id: menuId } = await tx.menuDuJour.upsert({
      where: { restaurantId_jour_creneau: { restaurantId, jour, creneau } },
      update: { updatedAt: new Date() },
      create: { restaurantId, jour, creneau },
      select: { id: true },
    });
    await tx.platDuMenu.deleteMany({ where: { restaurantId, menuId, platId: { notIn: platIds } } });
    await tx.platDuMenu.createMany({ data: platIds.map((platId) => ({ restaurantId, menuId, platId })), skipDuplicates: true });
    return "ok";
  });
}

type Service = { jour: Date; creneau: Creneau };

/**
 * Copie les plats d'un menu vers d'autres services, et renvoie le nombre de menus créés. Un service qui a déjà
 * un menu n'est jamais remplacé : des clients y ont peut-être choisi leur plat.
 */
export async function copierMenu(restaurantId: string, source: Service, cibles: Service[]): Promise<number> {
  const temps = [source, ...cibles].map((s) => s.jour.getTime());
  const [menus, actifs] = await Promise.all([lireMenus(restaurantId, new Date(Math.min(...temps)), new Date(Math.max(...temps))), lirePlats(restaurantId)]);
  const platIds = (trouverMenu(menus, source.jour, source.creneau)?.plats ?? []).map((p) => p.plat.id).filter((id) => actifs.some((a) => a.id === id));
  if (platIds.length === 0) return 0;
  let copies = 0;
  // L'un après l'autre : la base n'accepte que peu de connexions à la fois.
  for (const cible of cibles) {
    if (trouverMenu(menus, cible.jour, cible.creneau)) continue;
    if ((await enregistrerMenu({ restaurantId, ...cible, platIds })) === "ok") copies += 1;
  }
  return copies;
}

/** Marque un plat du menu d'aujourd'hui épuisé, ou de nouveau disponible. */
export async function marquerEpuise(restaurantId: string, id: string, epuise: boolean): Promise<boolean> {
  const { count } = await db.platDuMenu.updateMany({ where: { id, restaurantId, menu: { jour: aujourdhui() } }, data: { epuise } });
  return count === 1;
}

export type MenuLu = Awaited<ReturnType<typeof lireMenus>>[number];
export const trouverMenu = (menus: MenuLu[], jour: Date, creneau: Creneau) => menus.find((m) => m.creneau === creneau && memeJour(m.jour, jour));

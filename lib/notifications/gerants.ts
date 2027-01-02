import "server-only";
import { Role, StatutAbonnement, StatutFermeture, type Creneau, type TypeAlerte } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { ajouterJours } from "@/lib/dates";
import { db } from "@/lib/db";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterFcfa, formaterJour } from "@/lib/format";
import { garderNouveaux } from "@/lib/notifications/doublons";
import type { MessagePush } from "@/lib/notifications/regles";
import { envoyer, PUSH_ACTIF } from "@/lib/notifications/envoi";
import { menusManquants, rappelDeFin } from "@/lib/notifications/regles";
import { servicesDuJour } from "@/lib/public/regles";
import { lirePeriodeDuJour } from "@/lib/ramadan/service";
import { HORAIRES_PROPOSES, lireHoraires } from "@/lib/restaurant/profil";
import { resumerPaiements } from "@/lib/stats/calculs";

/*
 * Notifications des gérants. Sans session : les destinataires viennent de la table Membre, relue à chaque
 * envoi. Un accès retiré ou un restaurant suspendu ne reçoit donc plus rien.
 */
async function lireGerants(alerte: TypeAlerte, restaurantId?: string) {
  return db.membre.findMany({
    where: { role: Role.GERANT, actif: true, alertes: { has: alerte }, restaurantId, restaurant: { statut: "ACTIF" }, utilisateur: { abonnementsPush: { some: PUSH_ACTIF } } },
    select: { utilisateurId: true, restaurant: { select: { id: true, nom: true, horaires: true } } },
  });
}
type Gerant = Awaited<ReturnType<typeof lireGerants>>[number];

/** Un client attend une réponse : envoyé à tous les gérants du restaurant qui reçoivent les notifications. */
export async function prevenirGerants(restaurantId: string, message: MessagePush) {
  const gerants = await db.membre.findMany({
    where: { restaurantId, role: Role.GERANT, actif: true, utilisateur: { abonnementsPush: { some: PUSH_ACTIF } } },
    select: { utilisateurId: true },
  });
  await envoyer(gerants.map((g) => ({ utilisateurId: g.utilisateurId, message })));
}

/** Restaurants de ces gérants, chacun une fois. */
const restaurantsDe = (gerants: Gerant[]) => [...new Map(gerants.map((g) => [g.restaurant.id, g.restaurant])).values()];

const JOURS_AVANT = 3;
/** Un restaurant qui n'a publié aucun menu depuis ce délai ne s'en sert pas : on ne le dérange pas. */
const JOURS_HABITUDE = 14;

/** Par restaurant, nombre d'abonnements qui finissent dans trois jours sans suite déjà payée. */
export async function compterFinsProches(restaurantIds: string[], auj: Date): Promise<Map<string, number>> {
  const abonnements = await db.abonnement.findMany({
    where: { restaurantId: { in: restaurantIds }, statut: StatutAbonnement.ACTIF, dateFin: { gte: ajouterJours(auj, JOURS_AVANT) } },
    select: { restaurantId: true, clientId: true, dateFin: true, repasRestants: true },
  });
  const parClient = Map.groupBy(abonnements, (a) => `${a.restaurantId}:${a.clientId}`);
  const nombres = new Map<string, number>();
  for (const a of abonnements) {
    if (rappelDeFin(a, parClient.get(`${a.restaurantId}:${a.clientId}`) ?? [], auj) === JOURS_AVANT) nombres.set(a.restaurantId, (nombres.get(a.restaurantId) ?? 0) + 1);
  }
  return nombres;
}

/** Par restaurant, services d'aujourd'hui dont le menu manque alors qu'il est publié d'habitude. */
export async function lireMenusManquants(restaurants: Gerant["restaurant"][], auj: Date): Promise<Map<string, Creneau[]>> {
  const restaurantId = { in: restaurants.map((r) => r.id) };
  const [menus, fermetures] = await Promise.all([
    db.menuDuJour.findMany({ where: { restaurantId, jour: { gte: ajouterJours(auj, -JOURS_HABITUDE), lte: auj }, plats: { some: {} } }, select: { restaurantId: true, jour: true, creneau: true } }),
    db.fermeture.findMany({ where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateDebut: { lte: auj }, dateFin: { gte: auj } }, select: { restaurantId: true, creneaux: true } }),
  ]);
  const manquants = new Map<string, Creneau[]>();
  for (const r of restaurants) {
    const siens = menus.filter((m) => m.restaurantId === r.id);
    if (siens.length === 0) continue;
    const horaires = (await lirePeriodeDuJour(r.id, auj))?.horaires ?? lireHoraires(r.horaires) ?? HORAIRES_PROPOSES;
    const fermes = fermetures.filter((f) => f.restaurantId === r.id).flatMap((f) => f.creneaux);
    const services = servicesDuJour(horaires, auj, fermes).map((s) => s.creneau);
    const liste = menusManquants(services, siens, auj);
    if (liste.length > 0) manquants.set(r.id, liste);
  }
  return manquants;
}

/** Chiffres du jour d'un restaurant, repas annulés et remboursements déduits. */
export async function lireBilan(restaurantId: string, jour: Date) {
  const pendant = { gte: jour, lt: ajouterJours(jour, 1) };
  const [repas, paiements, ventes] = await Promise.all([
    db.repas.count({ where: { restaurantId, dateHeure: pendant, corrections: { none: {} } } }),
    db.paiement.groupBy({ by: ["moyen", "nature"], where: { restaurantId, payeLe: pendant }, _sum: { montantFcfa: true } }),
    db.abonnement.count({ where: { restaurantId, repris: false, createdAt: pendant } }),
  ]);
  return { repas, ventes, encaisse: resumerPaiements(paiements.map((p) => ({ moyen: p.moyen, nature: p.nature, montant: p._sum.montantFcfa ?? 0 }))).total };
}

type Message = { gerant: Gerant; type: TypeAlerte; titre: string; corps: string; page: string };

async function envoyerUneFois(messages: Message[], jour: Date) {
  const nouveaux = await garderNouveaux(messages, (m) => `gerant:${m.type}:${m.gerant.restaurant.id}:${m.gerant.utilisateurId}:${ecrireJour(jour)}`);
  const acceptes = await envoyer(
    nouveaux.map(({ gerant, type, ...m }) => ({ utilisateurId: gerant.utilisateurId, message: { ...m, sujet: `gerant:${type}:${gerant.restaurant.id}` } })),
  );
  return { rappels: nouveaux.length, acceptes };
}

/** Le matin : clients à relancer et menu à préparer. */
export async function envoyerMatin(auj: Date) {
  const t = await getTranslations("notifications.gerant");
  const [pourFins, pourMenus] = await Promise.all([lireGerants("ABONNEMENTS"), lireGerants("MENU")]);
  const fins = await compterFinsProches(restaurantsDe(pourFins).map((r) => r.id), auj);
  const manquants = await lireMenusManquants(restaurantsDe(pourMenus), auj);
  const messages: Message[] = [];
  for (const gerant of pourFins) {
    const n = fins.get(gerant.restaurant.id) ?? 0;
    if (n > 0) messages.push({ gerant, type: "ABONNEMENTS", titre: gerant.restaurant.nom, corps: t("fins", { n, date: formaterJour(ajouterJours(auj, JOURS_AVANT)) }), page: "/subscribers" });
  }
  for (const gerant of pourMenus) {
    const services = manquants.get(gerant.restaurant.id);
    if (services) messages.push({ gerant, type: "MENU", titre: gerant.restaurant.nom, corps: t(`menu.${services.length > 1 ? "LES_DEUX" : services[0]}`), page: "/menu" });
  }
  return envoyerUneFois(messages, auj);
}

/** Le soir : le bilan de la journée. Rien si le restaurant n'a pas travaillé. */
export async function envoyerBilans(jour: Date) {
  const t = await getTranslations("notifications.gerant");
  const gerants = await lireGerants("BILAN");
  const messages: Message[] = [];
  // Un restaurant après l'autre, pour ne pas prendre toutes les connexions à la base.
  for (const restaurant of restaurantsDe(gerants)) {
    const { repas, ventes, encaisse } = await lireBilan(restaurant.id, jour);
    if (repas === 0 && ventes === 0 && encaisse === 0) continue;
    const corps = t("bilan", { repas, ventes, montant: formaterFcfa(encaisse) });
    for (const gerant of gerants.filter((g) => g.restaurant.id === restaurant.id)) messages.push({ gerant, type: "BILAN", titre: restaurant.nom, corps, page: "/dashboard" });
  }
  return envoyerUneFois(messages, jour);
}

/** Tout de suite : un membre de l'équipe valide trop de repas à la suite. */
export async function prevenirRythme(restaurantId: string, serveurId: string, repas: number) {
  const gerants = await lireGerants("RYTHME", restaurantId);
  if (gerants.length === 0) return;
  const t = await getTranslations("notifications.gerant");
  const serveur = await db.utilisateur.findUniqueOrThrow({ where: { id: serveurId }, select: { nom: true } });
  await envoyer(
    gerants.map((g) => ({
      utilisateurId: g.utilisateurId,
      message: { titre: g.restaurant.nom, corps: t("rythme", { nom: serveur.nom, repas }), page: "/dashboard", sujet: `gerant:RYTHME:${restaurantId}` },
    })),
  );
}

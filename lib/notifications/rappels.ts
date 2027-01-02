import "server-only";
import { StatutAbonnement, StatutFermeture, type Creneau } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { ajouterJours, memeJour } from "@/lib/dates";
import { db } from "@/lib/db";
import { ecrireJour, porteeDe } from "@/lib/fermetures/validation";
import { formaterDate, formaterJour } from "@/lib/format";
import { envoyer, PUSH_ACTIF, type Envoi } from "@/lib/notifications/envoi";
import { garderNouveaux } from "@/lib/notifications/doublons";
import { rappelDeFin } from "@/lib/notifications/regles";

/*
 * Rappels du soir, pour tous les restaurants actifs : tâche automatique, sans session. Chaque message part
 * d'un abonnement du client et ne parle que du restaurant de cet abonnement.
 */
type Commun = { utilisateurId: string; restaurant: { id: string; nom: string; slug: string } };
export type Rappel = Commun &
  (
    | { type: "fin"; abonnementId: string; jours: number; dateFin: Date; repasRestants: number | null }
    | { type: "fermeture"; fermetureId: string; dateDebut: Date; dateFin: Date; creneaux: Creneau[]; finAbonnement: Date }
    | { type: "ramadan"; periodeId: string }
  );

/** Qui prévenir ce jour-là, et de quoi. Seulement les personnes qui ont accepté les notifications. */
export async function lireRappels(auj: Date): Promise<Rappel[]> {
  const demain = ajouterJours(auj, 1);
  const abonnements = await db.abonnement.findMany({
    where: { statut: StatutAbonnement.ACTIF, dateFin: { gte: demain }, restaurant: { statut: "ACTIF" }, client: { abonnementsPush: { some: PUSH_ACTIF } } },
    orderBy: { dateFin: "asc" },
    select: { id: true, clientId: true, restaurantId: true, dateDebut: true, dateFin: true, repasRestants: true, creneaux: true, restaurant: { select: { id: true, nom: true, slug: true } } },
  });
  if (abonnements.length === 0) return [];
  const restaurantId = { in: [...new Set(abonnements.map((a) => a.restaurantId))] };
  const [fermetures, periodes] = await Promise.all([
    db.fermeture.findMany({ where: { restaurantId, statut: StatutFermeture.CONFIRMEE, dateDebut: demain }, select: { id: true, restaurantId: true, dateDebut: true, dateFin: true, creneaux: true } }),
    db.periodeSpeciale.findMany({ where: { restaurantId, annuleeLe: null, dateDebut: demain }, select: { id: true, restaurantId: true } }),
  ]);

  const rappels = new Map<string, Rappel>();
  for (const a of abonnements) {
    const commun = { utilisateurId: a.clientId, restaurant: a.restaurant };
    const autres = abonnements.filter((b) => b.id !== a.id && b.clientId === a.clientId && b.restaurantId === a.restaurantId);
    const jours = rappelDeFin(a, autres, auj);
    if (jours !== null) rappels.set(`fin:${a.id}`, { ...commun, type: "fin", abonnementId: a.id, jours, dateFin: a.dateFin, repasRestants: a.repasRestants });
    // Une seule fois par client, même avec deux abonnements : le plus long donne la date de fin.
    for (const f of fermetures) {
      if (f.restaurantId === a.restaurantId && a.dateDebut <= f.dateFin && f.creneaux.some((c) => a.creneaux.includes(c))) {
        rappels.set(`fermeture:${f.id}:${a.clientId}`, { ...commun, type: "fermeture", fermetureId: f.id, dateDebut: f.dateDebut, dateFin: f.dateFin, creneaux: f.creneaux, finAbonnement: a.dateFin });
      }
    }
    for (const p of periodes) if (p.restaurantId === a.restaurantId) rappels.set(`ramadan:${p.id}:${a.clientId}`, { ...commun, type: "ramadan", periodeId: p.id });
  }
  return [...rappels.values()];
}

const cle = (r: Rappel) => `${r.type}:${r.type === "fin" ? r.abonnementId : r.type === "fermeture" ? r.fermetureId : r.periodeId}:${r.utilisateurId}`;

/** Envoie les rappels du soir. */
export async function envoyerRappels(auj: Date): Promise<{ rappels: number; acceptes: number }> {
  const t = await getTranslations("notifications.rappels");
  const tFermeture = await getTranslations("accueilClient.fermeture");
  const rappels = await garderNouveaux(await lireRappels(auj), (r) => `${cle(r)}:${ecrireJour(auj)}`);
  const envois = rappels.map((r): Envoi => {
    const { nom: restaurant, slug } = r.restaurant;
    const commun = { page: `/home?restaurant=${encodeURIComponent(slug)}`, sujet: `${r.type}:${slug}` };
    if (r.type === "ramadan") return { utilisateurId: r.utilisateurId, message: { ...commun, titre: t("ramadan.titre"), corps: t("ramadan.corps", { restaurant }) } };
    if (r.type === "fin") {
      const date = formaterDate(r.dateFin);
      return {
        utilisateurId: r.utilisateurId,
        message: { ...commun, titre: t("fin.titre", { n: r.jours, restaurant }), corps: r.repasRestants === null ? t("fin.illimite", { date }) : t("fin.repas", { n: r.repasRestants, date }) },
      };
    }
    const portee = porteeDe(r.creneaux);
    const quand = memeJour(r.dateDebut, r.dateFin)
      ? tFermeture(`unJour.${portee}`, { date: formaterJour(r.dateDebut) })
      : tFermeture(`periode.${portee}`, { debut: formaterJour(r.dateDebut), fin: formaterJour(r.dateFin) });
    return { utilisateurId: r.utilisateurId, message: { ...commun, titre: t("fermeture.titre", { restaurant }), corps: t("fermeture.corps", { quand, date: formaterDate(r.finAbonnement) }) } };
  });
  return { rappels: rappels.length, acceptes: await envoyer(envois) };
}

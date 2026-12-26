import "server-only";
import { cookies } from "next/headers";
import type { AppareilClient } from "@prisma/client";
import { db } from "@/lib/db";

/** Identifiant de l'appareil : il ne donne aucun droit sans la session du client. */
const COOKIE = "fadidi_appareil";
const DUREE_COOKIE_S = 400 * 24 * 60 * 60;

/** « Android, Chrome » : assez pour que le client et le gérant reconnaissent le téléphone. */
function decrire(agent: string): string {
  const trouver = (paires: [RegExp, string][]) => paires.find(([motif]) => motif.test(agent))?.[1];
  const systeme = trouver([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS/, "Mac"]]);
  const navigateur = trouver([[/SamsungBrowser/, "Samsung Internet"], [/Edg/, "Edge"], [/OPR|Opera/, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  return [systeme, navigateur].filter(Boolean).join(", ") || "Appareil inconnu";
}

/**
 * Retrouve l'appareil de cette personne, ou l'enregistre à sa première visite. Un téléphone partagé entre
 * deux comptes donne deux appareils. À appeler depuis une Server Action (écrit un cookie).
 */
export async function retrouverAppareil(utilisateurId: string, agent: string): Promise<AppareilClient> {
  const pot = await cookies();
  const id = pot.get(COOKIE)?.value;
  const trouve = id ? await db.appareilClient.findFirst({ where: { id, utilisateurId } }) : null;
  if (trouve?.revoqueLe) {
    // Téléphone bloqué (F-55) : une session Clerk reste valable jusqu'à une minute après sa fermeture. Sans
    // une nouvelle connexion au comptoir depuis le blocage, ce téléphone n'obtient pas de nouvelle graine.
    const reconnecte = await db.jetonConnexion.count({ where: { utilisateurId, utiliseLe: { gt: trouve.revoqueLe } } });
    if (reconnecte === 0) throw new Error("Appareil révoqué");
  }
  const connu = trouve?.revoqueLe ? null : trouve;
  const libelle = decrire(agent);
  const appareil = connu
    ? await db.appareilClient.update({ where: { id: connu.id }, data: { derniereActiviteLe: new Date(), libelle } })
    : await db.appareilClient.create({ data: { utilisateurId, libelle } });
  pot.set(COOKIE, appareil.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DUREE_COOKIE_S });
  return appareil;
}

/** Téléphones du client encore autorisés, du plus récent au plus ancien, et celui qui ouvre la page. */
export async function lireAppareils(utilisateurId: string) {
  const appareils = await db.appareilClient.findMany({
    where: { utilisateurId, revoqueLe: null },
    orderBy: { derniereActiviteLe: "desc" },
    take: 5,
    select: { id: true, libelle: true, derniereActiviteLe: true },
  });
  return { appareils, actuelId: (await cookies()).get(COOKIE)?.value };
}

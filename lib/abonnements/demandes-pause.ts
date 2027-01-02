import "server-only";
import { Role } from "@prisma/client";
import { z } from "zod";
import { enCours } from "@/lib/abonnements/liste";
import { trouverPausables, type RefusPause } from "@/lib/abonnements/pause";
import { MOTIFS_PAUSE, type PeriodePause } from "@/lib/abonnements/pause-regles";
import { aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { ecrireJour, lireJour } from "@/lib/fermetures/validation";
import { getRedis, permis } from "@/lib/redis";

/*
 * Pauses demandées par les clients (F-10). Une demande ne change rien à l'abonnement : seul le gérant le met en
 * pause. Elle attend donc dans Redis ; la pause acceptée, elle, est écrite en base et au journal.
 */
const DUREE_S = 30 * 24 * 3600;
/** Demandes par heure et par client : chacune prévient le gérant. */
const MAX_CLIENT = 5;
const cle = (restaurantId: string) => `pause:demandes:${restaurantId}`;

const date = z.string().transform((v, ctx) => {
  const jour = lireJour(v);
  if (jour) return jour;
  ctx.addIssue({ code: "custom" });
  return z.NEVER;
});
const schemaDemande = z.object({ dateDebut: date, dateFin: date, motif: z.enum(MOTIFS_PAUSE), refusee: z.boolean() });
export type DemandePause = z.output<typeof schemaDemande>;

/** Demandes de ce restaurant, par client, sans celles dont les jours sont passés. Lance une erreur si Redis ne répond pas. */
async function lire(restaurantId: string): Promise<Map<string, DemandePause>> {
  const auj = aujourdhui();
  const brutes = (await getRedis().hgetall<Record<string, unknown>>(cle(restaurantId))) ?? {};
  const demandes = new Map<string, DemandePause>();
  for (const [clientId, brute] of Object.entries(brutes)) {
    const { data } = schemaDemande.safeParse(brute);
    if (data && data.dateFin >= auj) demandes.set(clientId, data);
  }
  return demandes;
}

/** Pour l'affichage : aucune demande si Redis ne répond pas, le reste de la page s'affiche. */
export const lireDemandesPause = (restaurantId: string) =>
  lire(restaurantId).catch(() => {
    console.error("Demandes de pause non lues");
    return new Map<string, DemandePause>();
  });

async function ecrire(restaurantId: string, clientId: string, d: DemandePause) {
  const valeur = { dateDebut: ecrireJour(d.dateDebut), dateFin: ecrireJour(d.dateFin), motif: d.motif, refusee: d.refusee };
  await getRedis().multi().hset(cle(restaurantId), { [clientId]: valeur }).expire(cle(restaurantId), DUREE_S).exec();
}

export async function oublierDemandePause(restaurantId: string, clientId: string): Promise<void> {
  await getRedis()
    .hdel(cle(restaurantId), clientId)
    .catch(() => console.error("Demande de pause non retirée"));
}

/** Demandes sans réponse, avec le nom du client, pour le gérant. */
export async function listerDemandesPause(restaurantId: string) {
  const demandes = new Map([...(await lireDemandesPause(restaurantId))].filter(([, d]) => !d.refusee));
  if (demandes.size === 0) return [];
  const clients = await db.utilisateur.findMany({
    where: { id: { in: [...demandes.keys()] }, membres: { some: { restaurantId, role: Role.CLIENT, actif: true } }, abonnements: { some: enCours(restaurantId) } },
    select: { id: true, nom: true },
  });
  return clients
    .flatMap((client) => {
      const demande = demandes.get(client.id);
      return demande ? [{ client, ...demande }] : [];
    })
    .sort((x, y) => x.dateDebut.getTime() - y.dateDebut.getTime());
}

/** Demande d'un client, pour tous ses abonnements en cours dans ce restaurant, lu dans SA session. Une nouvelle demande remplace l'ancienne. */
export async function demanderPause(clientId: string, restaurantId: string, saisie: PeriodePause & Pick<DemandePause, "motif">): Promise<{ ok: true } | { ok: false; raison: RefusPause | "tropVite" }> {
  const pausables = await trouverPausables(db, restaurantId, clientId, saisie);
  if (!pausables.ok) return pausables;
  if (!(await permis(`pause:client:${clientId}`, MAX_CLIENT))) return { ok: false, raison: "tropVite" };
  await ecrire(restaurantId, clientId, { ...saisie, refusee: false });
  return { ok: true };
}

/** Pour le profil du client : sa pause et sa demande dans chacun de ses restaurants où il a un abonnement commencé. */
export async function lirePausesClient(clientId: string, restaurantIds: string[]) {
  const auj = aujourdhui();
  const abonnements = await db.abonnement.findMany({
    where: { clientId, restaurantId: { in: restaurantIds }, statut: "ACTIF", dateDebut: { lte: auj }, dateFin: { gte: auj } },
    select: { restaurantId: true, pauses: { where: { annuleeLe: null, dateFin: { gte: auj } }, orderBy: { dateDebut: "asc" }, select: { dateDebut: true, dateFin: true } } },
  });
  const parRestaurant = [...Map.groupBy(abonnements, (a) => a.restaurantId)];
  return new Map(
    await Promise.all(
      parRestaurant.map(async ([restaurantId, siens]) => {
        const possible = siens.some((a) => a.pauses.length === 0);
        return [restaurantId, { prevue: siens.flatMap((a) => a.pauses).at(0) ?? null, possible, demande: possible ? ((await lireDemandesPause(restaurantId)).get(clientId) ?? null) : null }] as const;
      }),
    ),
  );
}

/** La demande de ce client qui attend une réponse, telle qu'il l'a faite. */
export async function trouverDemandePause(restaurantId: string, clientId: string): Promise<DemandePause | null> {
  const demande = (await lire(restaurantId)).get(clientId);
  return demande && !demande.refusee ? demande : null;
}

/** Le client verra la réponse dans son profil. */
export const refuserDemandePause = (restaurantId: string, clientId: string, demande: DemandePause) => ecrire(restaurantId, clientId, { ...demande, refusee: true });

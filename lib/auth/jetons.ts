import "server-only";
import { z } from "zod";
import { getClerk } from "@/lib/clerk";
import { CanalConnexion, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { journaliser } from "@/lib/audit";

/** Durée de validité par canal (cahier, section 4.7). */
const DUREE_SECONDES: Record<CanalConnexion, number> = {
  QR_COMPTOIR: 10 * 60,
  WHATSAPP: 15 * 60,
  SMS: 10 * 60,
};

const parametres = z.object({
  utilisateurId: z.string().min(1),
  restaurantId: z.string().min(1),
  canal: z.enum(CanalConnexion),
  /** Membre de l'équipe qui remet le jeton ; vide pour un script d'administration. */
  creeParId: z.string().min(1).nullable(),
});

export type JetonCree = {
  /** Identifiant de la ligne JetonConnexion, pour suivre sa consommation. Ne permet pas de se connecter. */
  id: string;
  /** Lien à mettre dans le QR ou le message. Contient le jeton : ne jamais le journaliser. */
  url: string;
  expireLe: Date;
  dureeSecondes: number;
};

/**
 * Un gérant peut-il remettre un QR de connexion à cette personne depuis l'écran de vente ?
 * Non si elle fait partie d'une équipe (n'importe quel restaurant) ou si elle est super-admin : le QR
 * ouvre le compte lié au numéro saisi, et donnerait donc accès à un espace de gestion.
 */
export async function peutRecevoirQrClient(utilisateurId: string): Promise<boolean> {
  const protege = await db.utilisateur.findFirst({
    where: {
      id: utilisateurId,
      OR: [{ estSuperAdmin: true }, { membres: { some: { actif: true, role: { not: Role.CLIENT } } } }],
    },
    select: { id: true },
  });
  return protege === null;
}

/**
 * Un gérant peut-il ajouter cette personne à son équipe et lui remettre un QR de connexion ?
 * Non si elle est super-admin, gérante quelque part, ou dans l'équipe d'un AUTRE restaurant : le QR ouvre
 * tout son compte, et donnerait donc accès à un espace qui n'est pas celui de ce gérant (règle absolue 1).
 */
export async function peutEtreDansEquipe(utilisateurId: string, restaurantId: string): Promise<boolean> {
  const protege = await db.utilisateur.findFirst({
    where: {
      id: utilisateurId,
      OR: [
        { estSuperAdmin: true },
        { membres: { some: { actif: true, role: Role.GERANT } } },
        { membres: { some: { actif: true, role: { not: Role.CLIENT }, restaurantId: { not: restaurantId } } } },
      ],
    },
    select: { id: true },
  });
  return protege === null;
}

/** Restaurant qui a ouvert ce compte : le premier, encore actif, où la personne est inscrite. */
export async function restaurantDuCompte(utilisateurId: string): Promise<string | null> {
  const premier = await db.membre.findFirst({
    where: { utilisateurId, actif: true, restaurant: { statut: "ACTIF" } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { restaurantId: true },
  });
  return premier?.restaurantId ?? null;
}

/**
 * Ce compte a-t-il été ouvert par un AUTRE restaurant ? Un QR de connexion ouvre tout le compte : sans cette
 * règle, un gérant pourrait vendre une formule à un client d'ailleurs, scanner le code lui-même et voir ses
 * abonnements chez l'autre (règle absolue 1). Un accès d'équipe retiré ou un restaurant suspendu ne compte
 * plus : la personne n'est jamais bloquée par un restaurant qu'elle a quitté.
 */
export async function compteOuvertAilleurs(utilisateurId: string, restaurantId: string): Promise<boolean> {
  const premier = await restaurantDuCompte(utilisateurId);
  return premier !== null && premier !== restaurantId;
}

/**
 * Crée un jeton de connexion à usage unique (sign-in token Clerk) pour un utilisateur.
 * Les jetons encore en attente de cet utilisateur sont annulés d'abord.
 * Si la personne fait partie de l'équipe du restaurant, son organisation est activée à la connexion.
 */
export async function creerJetonConnexion(entree: z.input<typeof parametres>): Promise<JetonCree> {
  const { utilisateurId, restaurantId, canal, creeParId } = parametres.parse(entree);
  const clerk = getClerk();
  const maintenant = new Date();

  const [utilisateur, restaurant, roleEquipe] = await Promise.all([
    db.utilisateur.findUniqueOrThrow({ where: { id: utilisateurId } }),
    db.restaurant.findUniqueOrThrow({ where: { id: restaurantId } }),
    db.membre.findFirst({ where: { utilisateurId, restaurantId, actif: true, role: { not: Role.CLIENT } } }),
  ]);

  // Un nouveau jeton annule les précédents encore en attente (même expirés : pas de comparaison d'heures).
  const enAttente = await db.jetonConnexion.findMany({
    where: { utilisateurId, utiliseLe: null, annuleLe: null },
    select: { id: true, clerkTokenId: true },
  });

  // En parallèle, pour ne pas faire attendre le client au comptoir : le nouveau jeton n'est renvoyé
  // qu'une fois les anciens révoqués et annulés.
  const duree = DUREE_SECONDES[canal];
  const [jetonClerk] = await Promise.all([
    clerk.signInTokens.createSignInToken({
      userId: utilisateur.clerkUserId,
      expiresInSeconds: duree,
      // Activer le restaurant à la connexion pour l'équipe (les clients ne sont pas dans l'organisation).
      orgId: roleEquipe ? restaurant.clerkOrgId : undefined,
    }),
    db.jetonConnexion.updateMany({ where: { id: { in: enAttente.map((j) => j.id) }, utiliseLe: null }, data: { annuleLe: maintenant } }),
    ...enAttente.map((j) =>
      clerk.signInTokens.revokeSignInToken(j.clerkTokenId).catch(() => {
        // Déjà utilisé ou expiré chez Clerk : rien à révoquer.
      }),
    ),
  ]);

  const expireLe = new Date(maintenant.getTime() + duree * 1000);
  const id = await db.$transaction(async (tx) => {
    const jeton = await tx.jetonConnexion.create({
      data: { restaurantId, utilisateurId, canal, clerkTokenId: jetonClerk.id, creeParId, expireLe },
    });
    await journaliser(
      { restaurantId, auteurId: creeParId, action: "jeton.cree", cible: `JetonConnexion:${jeton.id}`, apres: { canal, utilisateurId, expireLe: expireLe.toISOString() } },
      tx,
    );
    return jeton.id;
  });

  const url = new URL("/token", getEnv().APP_URL);
  url.searchParams.set("t", jetonClerk.token);
  return { id, url: url.toString(), expireLe, dureeSecondes: duree };
}

/**
 * Juste après une connexion par jeton : marque comme utilisé le dernier jeton en attente de cet
 * utilisateur et annule les autres. Sert à l'écran du gérant (« connecté sur le téléphone de… », F-54).
 * Sans effet s'il n'y a plus rien en attente (page rechargée, double appel).
 * L'utilisateur vient de la session, jamais d'un paramètre.
 */
export async function marquerJetonUtilise(utilisateurId: string, appareil: string | null): Promise<void> {
  const enAttente = await db.jetonConnexion.findMany({
    where: { utilisateurId, utiliseLe: null, annuleLe: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, clerkTokenId: true },
  });
  if (enAttente.length === 0) return;
  const [dernier, ...autres] = enAttente;
  const maintenant = new Date();

  await db.$transaction(async (tx) => {
    // La condition utiliseLe: null rend l'opération sûre si deux appels arrivent en même temps.
    const marque = await tx.jetonConnexion.updateMany({
      where: { id: dernier.id, utiliseLe: null, annuleLe: null },
      data: { utiliseLe: maintenant, appareil: appareil?.slice(0, 200) ?? null },
    });
    if (marque.count === 0) return;
    await tx.jetonConnexion.updateMany({
      where: { id: { in: autres.map((j) => j.id) }, utiliseLe: null, annuleLe: null },
      data: { annuleLe: maintenant },
    });
  });

  // Par sécurité, on révoque aussi chez Clerk tout ce qui pourrait encore servir.
  const clerk = getClerk();
  await Promise.all(
    enAttente.map((j) =>
      clerk.signInTokens.revokeSignInToken(j.clerkTokenId).catch(() => {
        // Déjà consommé ou expiré chez Clerk : c'est le cas normal.
      }),
    ),
  );
}

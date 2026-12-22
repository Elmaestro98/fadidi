import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { Role, type Restaurant, type Utilisateur } from "@prisma/client";
import { db } from "@/lib/db";
import { getUtilisateur } from "@/lib/auth/session";

/*
 * Gardes des espaces. Règles absolues 1 et 2 (CLAUDE.md) :
 * - le restaurant vient de la session (organisation Clerk active), jamais d'un paramètre ;
 * - le rôle est relu dans la table Membre à chaque appel.
 * Chaque Server Action et route API doit appeler ces fonctions, pas seulement les gabarits.
 */

export type EspaceEquipe = "gerant" | "serveur" | "cuisine";

/** Rôles admis dans chaque espace de l'équipe (cahier, sections 3 et 5.4). */
const ROLES_ADMIS: Record<EspaceEquipe, Role[]> = {
  gerant: [Role.GERANT],
  serveur: [Role.SERVEUR, Role.GERANT],
  cuisine: [Role.CUISINE, Role.GERANT],
};

export type SessionEquipe = {
  utilisateur: Utilisateur;
  restaurant: Restaurant;
  role: Role;
};

/** Retrouve le rôle de la personne dans le restaurant actif de sa session, ou null. */
export async function lireSessionEquipe(espace: EspaceEquipe): Promise<SessionEquipe | null> {
  const { orgId } = await auth();
  const utilisateur = await getUtilisateur();
  if (!utilisateur || !orgId) return null;

  const membre = await db.membre.findFirst({
    where: {
      utilisateurId: utilisateur.id,
      actif: true,
      role: { in: ROLES_ADMIS[espace] },
      restaurant: { clerkOrgId: orgId, statut: "ACTIF" },
    },
    include: { restaurant: true },
    // Si la personne a plusieurs rôles admis, le plus élevé (GERANT) passe en premier.
    orderBy: { role: "desc" },
  });
  if (!membre) return null;
  return { utilisateur, restaurant: membre.restaurant, role: membre.role };
}

/** Garde d'un espace de l'équipe : renvoie la session, ou redirige vers la connexion ou le refus. */
export async function exigerEquipe(espace: EspaceEquipe): Promise<SessionEquipe> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const session = await lireSessionEquipe(espace);
  if (!session) redirect("/access-denied");
  return session;
}

export type SessionClient = {
  utilisateur: Utilisateur;
  /** Restaurants où la personne est cliente (un même numéro peut l'être dans plusieurs). */
  restaurants: Restaurant[];
};

/** Garde de l'espace client. */
export async function exigerClient(): Promise<SessionClient> {
  const utilisateur = await getUtilisateur();
  if (!utilisateur) redirect("/sign-in");
  const membres = await db.membre.findMany({
    where: { utilisateurId: utilisateur.id, role: Role.CLIENT, actif: true, restaurant: { statut: "ACTIF" } },
    include: { restaurant: true },
    orderBy: { createdAt: "asc" },
  });
  if (membres.length === 0) redirect("/access-denied");
  return { utilisateur, restaurants: membres.map((m) => m.restaurant) };
}

/** Garde de l'espace super-admin. */
export async function exigerSuperAdmin(): Promise<Utilisateur> {
  const utilisateur = await getUtilisateur();
  if (!utilisateur) redirect("/sign-in");
  if (!utilisateur.estSuperAdmin) redirect("/access-denied");
  return utilisateur;
}

/** Page d'arrivée selon le rôle, utilisée juste après la connexion. */
export type Destination =
  | { type: "page"; href: string }
  /** Membre d'une équipe mais aucun restaurant actif dans la session : il faut en activer un. */
  | { type: "choisirRestaurant" }
  | { type: "refus" };

export async function destinationApresConnexion(): Promise<Destination> {
  const utilisateur = await getUtilisateur();
  if (!utilisateur) return { type: "page", href: "/sign-in" };
  if (utilisateur.estSuperAdmin) return { type: "page", href: "/admin" };

  const { orgId } = await auth();
  if (orgId) {
    const session = await lireSessionEquipe("serveur").then((s) => s ?? lireSessionEquipe("cuisine"));
    if (session?.role === Role.GERANT) return { type: "page", href: "/dashboard" };
    if (session?.role === Role.SERVEUR) return { type: "page", href: "/scanner" };
    if (session?.role === Role.CUISINE) return { type: "page", href: "/kitchen" };
  }

  const membres = await db.membre.findMany({
    where: { utilisateurId: utilisateur.id, actif: true, restaurant: { statut: "ACTIF" } },
    select: { role: true },
  });
  if (membres.some((m) => m.role !== Role.CLIENT)) return { type: "choisirRestaurant" };
  if (membres.some((m) => m.role === Role.CLIENT)) return { type: "page", href: "/home" };
  return { type: "refus" };
}

import "server-only";
import { Role, type Restaurant } from "@prisma/client";
import { getClerk } from "@/lib/clerk";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { fermerSessions } from "@/lib/auth/sessions";
import type { RoleEquipe } from "@/lib/personnel/validation";

type Equipe = { restaurant: Pick<Restaurant, "id" | "clerkOrgId">; auteurId: string };

const EQUIPE: Role[] = [Role.SERVEUR, Role.CUISINE];

/** Code d'erreur de l'API Clerk, ou chaîne vide. */
const codeClerk = (erreur: unknown) => String((erreur as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code ?? "");

/**
 * Donne un rôle à une personne dans l'équipe (F-46). Une personne n'a qu'un rôle de salle ou de cuisine à la
 * fois : l'ancien est désactivé, jamais effacé. L'appelant a déjà vérifié peutEtreDansEquipe().
 */
export async function donnerRole({ restaurant, auteurId }: Equipe, utilisateurId: string, role: RoleEquipe): Promise<{ ok: true; membreId: string } | { ok: false; raison: "complet" }> {
  const restaurantId = restaurant.id;
  const { clerkUserId, membres } = await db.utilisateur.findUniqueOrThrow({
    where: { id: utilisateurId },
    select: { clerkUserId: true, membres: { where: { restaurantId, role: { in: EQUIPE } }, select: { role: true, actif: true } } },
  });
  const ancien = membres.find((m) => m.actif)?.role ?? null;

  // Déjà dans l'équipe : un simple changement de rôle ne touche que la base.
  if (ancien === null) {
    // De retour après un départ : un téléphone resté connecté ne doit pas retrouver l'accès tout seul.
    if (membres.length > 0) await fermerSessions(clerkUserId);

    // L'équipe fait partie de l'organisation Clerk ; le vrai rôle reste dans Membre (règle absolue 2).
    try {
      await getClerk().organizations.createOrganizationMembership({ organizationId: restaurant.clerkOrgId, userId: clerkUserId, role: "org:member" });
    } catch (erreur) {
      const code = codeClerk(erreur);
      if (/quota|limit/.test(code)) return { ok: false, raison: "complet" };
      if (!code.includes("already")) throw erreur;
    }
  }

  return db.$transaction(async (tx) => {
    await tx.membre.updateMany({ where: { utilisateurId, restaurantId, role: { in: EQUIPE.filter((r) => r !== role) }, actif: true }, data: { actif: false } });
    const membre = await tx.membre.upsert({
      where: { utilisateurId_restaurantId_role: { utilisateurId, restaurantId, role } },
      update: { actif: true },
      create: { utilisateurId, restaurantId, role },
    });
    if (ancien !== role) {
      await journaliser({ restaurantId, auteurId, action: "role.attribue", cible: `Membre:${membre.id}`, avant: { role: ancien }, apres: { role } }, tx);
    }
    return { ok: true, membreId: membre.id };
  });
}

/**
 * Retire l'accès d'un membre (F-46). La base passe d'abord : l'accès s'arrête au clic suivant, même si Clerk
 * ne répond pas. Ses QR en attente sont annulés et ses téléphones déconnectés. Par défaut, un gérant ne peut
 * pas être retiré : seul le super-admin le demande, avec `roles`.
 */
export async function retirerAcces({ restaurant, auteurId }: Equipe, membreId: string, roles: Role[] = EQUIPE): Promise<boolean> {
  const restaurantId = restaurant.id;
  const membre = await db.membre.findFirst({
    where: { id: membreId, restaurantId, actif: true, role: { in: roles } },
    select: { id: true, role: true, utilisateurId: true, utilisateur: { select: { clerkUserId: true } } },
  });
  if (!membre) return false;

  const { utilisateurId } = membre;
  const jetons = await db.$transaction(async (tx) => {
    const retire = await tx.membre.updateMany({ where: { id: membre.id, actif: true }, data: { actif: false } });
    if (retire.count === 0) return [];
    const where = { utilisateurId, restaurantId, utiliseLe: null, annuleLe: null };
    const enAttente = await tx.jetonConnexion.findMany({ where, select: { clerkTokenId: true } });
    await tx.jetonConnexion.updateMany({ where, data: { annuleLe: new Date() } });
    await journaliser({ restaurantId, auteurId, action: "role.retire", cible: `Membre:${membre.id}`, avant: { role: membre.role, actif: true }, apres: { actif: false } }, tx);
    return enAttente;
  });

  const clerk = getClerk();
  const { clerkUserId } = membre.utilisateur;
  // Un gérant peut aussi être serveur : il reste alors dans l'organisation.
  const autreRole = await db.membre.count({ where: { utilisateurId, restaurantId, actif: true, role: { not: Role.CLIENT } } });
  const suites = await Promise.allSettled([
    ...jetons.map((j) => clerk.signInTokens.revokeSignInToken(j.clerkTokenId)),
    ...(autreRole === 0 ? [clerk.organizations.deleteOrganizationMembership({ organizationId: restaurant.clerkOrgId, userId: clerkUserId })] : []),
    fermerSessions(clerkUserId),
  ]);
  // Sans gravité pour les droits, relus dans Membre à chaque page : on garde seulement une trace.
  for (const s of suites) if (s.status === "rejected") console.error("Retrait d'accès : étape Clerk non faite", codeClerk(s.reason) || "inconnue");
  return true;
}

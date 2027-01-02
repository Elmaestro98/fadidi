import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import type { Utilisateur } from "@prisma/client";
import { journaliser } from "@/lib/audit";
import { estSurLaListe } from "@/lib/auth/super-admin";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";

/**
 * Fiche Utilisateur de la personne connectée, ou null si personne n'est connecté.
 * À la première connexion d'un membre de l'équipe (email ou Google), la fiche est créée
 * à partir du compte Clerk. Les clients, eux, ont leur fiche dès la vente (lib/auth/clients.ts).
 * Mise en cache le temps d'une requête : plusieurs appels ne font qu'une lecture.
 */
export const getUtilisateur = cache(async (): Promise<Utilisateur | null> => {
  const { userId } = await auth();
  if (!userId) return null;

  const existant = await db.utilisateur.findUnique({ where: { clerkUserId: userId } });
  if (existant) return accorderSuperAdmin(existant);

  const compte = await currentUser();
  if (!compte) return null;
  const email = compte.primaryEmailAddress?.emailAddress.toLowerCase() ?? null;
  const nom = [compte.firstName, compte.lastName].filter(Boolean).join(" ") || email || "";

  const cree = await db.utilisateur.upsert({
    where: { clerkUserId: userId },
    update: {},
    create: { clerkUserId: userId, nom, email, photoUrl: compte.imageUrl },
  });
  return accorderSuperAdmin(cree);
});

/**
 * Met estSuperAdmin d'accord avec SUPER_ADMIN_EMAILS, qui seule décide : un email retiré de la variable, ou un
 * accès écrit à la main dans la base, ne donne plus rien dès la page suivante.
 */
async function accorderSuperAdmin(utilisateur: Utilisateur): Promise<Utilisateur> {
  const liste = getEnv().SUPER_ADMIN_EMAILS;
  const voulu = estSurLaListe(utilisateur.email, liste);
  if (voulu === utilisateur.estSuperAdmin) return utilisateur;
  if (voulu) {
    // Une adresse non vérifiée a pu être saisie par quelqu'un d'autre : elle ne donne jamais d'accès.
    const compte = await currentUser();
    const verifie = compte?.emailAddresses.some((e) => estSurLaListe(e.emailAddress, liste) && e.verification?.status === "verified");
    if (!verifie) return utilisateur;
  }
  await db.$transaction(async (tx) => {
    const { count } = await tx.utilisateur.updateMany({ where: { id: utilisateur.id, estSuperAdmin: !voulu }, data: { estSuperAdmin: voulu } });
    if (count === 0) return;
    await journaliser(
      { restaurantId: null, auteurId: null, action: voulu ? "superadmin.nomme" : "superadmin.retire", cible: `Utilisateur:${utilisateur.id}`, avant: { estSuperAdmin: !voulu }, apres: { estSuperAdmin: voulu } },
      tx,
    );
  });
  return { ...utilisateur, estSuperAdmin: voulu };
}

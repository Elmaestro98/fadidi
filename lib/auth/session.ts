import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import type { Utilisateur } from "@prisma/client";
import { db } from "@/lib/db";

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
  if (existant) return existant;

  const compte = await currentUser();
  if (!compte) return null;
  const email = compte.primaryEmailAddress?.emailAddress.toLowerCase() ?? null;
  const nom = [compte.firstName, compte.lastName].filter(Boolean).join(" ") || email || "";

  return db.utilisateur.upsert({
    where: { clerkUserId: userId },
    update: {},
    create: { clerkUserId: userId, nom, email, photoUrl: compte.imageUrl },
  });
});

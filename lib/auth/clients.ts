import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getClerk } from "@/lib/clerk";
import { Role, type Utilisateur } from "@prisma/client";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { telephoneSenegal } from "@/lib/telephone";

const parametres = z.object({
  nom: z.string().trim().min(2, "Nom trop court").max(80),
  telephone: telephoneSenegal,
  restaurantId: z.string().min(1),
  /** Gérant qui fait la vente ; vide pour un script d'administration. */
  creeParId: z.string().min(1).nullable(),
});

/** Nom d'utilisateur Clerk technique, par exemple « c4f9a1e07b2d3 » (lettres et chiffres, 13 caractères). */
export function identifiantTechnique() {
  return `c${randomBytes(6).toString("hex")}`;
}

/**
 * Crée un compte sans mot de passe, chez Clerk et dans la base : la personne se connecte par jeton (QR).
 * Clerk ne prend pas en charge les numéros du Sénégal (unsupported_country_code, testé au lot 2).
 * Or un jeton de connexion exige un identifiant : on donne au compte Clerk un nom d'utilisateur
 * technique, jamais montré. Le numéro reste uniquement dans la base Fadidi.
 */
export async function creerUtilisateur({ nom, telephone }: { nom: string; telephone: string | null }): Promise<Utilisateur> {
  const [prenom, ...reste] = nom.split(" ");
  const compte = await getClerk().users.createUser({
    username: identifiantTechnique(),
    firstName: prenom,
    lastName: reste.join(" ") || undefined,
    skipPasswordRequirement: true,
  });
  return db.utilisateur.create({ data: { clerkUserId: compte.id, nom, telephone } });
}

/**
 * Crée (ou retrouve) le compte d'un client à partir de son nom et de son numéro, et le rattache
 * au restaurant (F-54). Un même numéro peut être client dans plusieurs restaurants : la fiche
 * existante est alors réutilisée. Le client n'a jamais de mot de passe : il se connecte par jeton.
 */
export async function creerCompteClient(entree: z.input<typeof parametres>): Promise<Utilisateur> {
  const { nom, telephone, restaurantId, creeParId } = parametres.parse(entree);

  const existant = await db.utilisateur.findFirst({
    where: { OR: [{ telephone }, { telephone2: telephone }] },
  });
  const client = existant ?? (await creerUtilisateur({ nom, telephone }));

  await db.$transaction(async (tx) => {
    const membre = await tx.membre.upsert({
      where: { utilisateurId_restaurantId_role: { utilisateurId: client.id, restaurantId, role: Role.CLIENT } },
      update: { actif: true },
      create: { utilisateurId: client.id, restaurantId, role: Role.CLIENT },
    });
    await journaliser(
      { restaurantId, auteurId: creeParId, action: "client.rattache", cible: `Membre:${membre.id}`, apres: { utilisateurId: client.id } },
      tx,
    );
  });

  return client;
}

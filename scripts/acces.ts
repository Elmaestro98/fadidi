/**
 * Outil d'administration pour le développement (lot 2), en attendant les écrans du gérant (lot 4)
 * et du super-admin (lot 8). Toujours lancé via npm, qui charge .env.local :
 *
 *   npm run acces -- restaurant "Chez Fatou"
 *   npm run acces -- role <email> <GERANT|SERVEUR|CUISINE> [slug-du-restaurant]
 *   npm run acces -- super-admin <email>
 *   npm run acces -- client "<nom>" "<téléphone>" [slug-du-restaurant]
 *   npm run acces -- jeton "<téléphone>" [slug-du-restaurant]
 *
 * « role » et « super-admin » visent une personne qui s'est déjà connectée une fois (/sign-in).
 * Chaque action est inscrite au journal d'audit. Refuse de tourner avec une clé Clerk de production.
 */
import { getClerk } from "@/lib/clerk";
import { CanalConnexion, Role } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { creerCompteClient } from "@/lib/auth/clients";
import { creerJetonConnexion } from "@/lib/auth/jetons";
import { telephoneSenegal } from "@/lib/telephone";

if (process.env.CLERK_SECRET_KEY?.startsWith("sk_live_")) {
  throw new Error("Refusé : ce script ne tourne qu'avec une clé Clerk de développement (sk_test_).");
}

/** « Chez Fatou » donne « chez-fatou ». */
function slugifier(nom: string) {
  return nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Restaurant visé : celui du slug donné, ou le seul existant. */
async function trouverRestaurant(slug?: string) {
  if (slug) return db.restaurant.findUniqueOrThrow({ where: { slug } });
  const restaurants = await db.restaurant.findMany({ take: 2 });
  if (restaurants.length !== 1) throw new Error("Précisez le slug du restaurant (plusieurs ou aucun restaurant).");
  return restaurants[0];
}

async function trouverParEmail(email: string) {
  const utilisateur = await db.utilisateur.findFirst({ where: { email: z.email().parse(email.toLowerCase()) } });
  if (!utilisateur) throw new Error(`Aucun compte pour ${email} : connectez-vous d'abord une fois sur /sign-in avec cet email.`);
  return utilisateur;
}

async function creerRestaurant(nom: string) {
  const nomValide = z.string().trim().min(2).max(80).parse(nom);
  const slug = slugifier(nomValide);
  const clerk = getClerk();
  const organisation = await clerk.organizations.createOrganization({ name: nomValide, slug });
  const restaurant = await db.restaurant.create({ data: { nom: nomValide, slug, clerkOrgId: organisation.id } });
  await journaliser({ restaurantId: restaurant.id, auteurId: null, action: "restaurant.cree", cible: `Restaurant:${restaurant.id}`, apres: { nom: nomValide, slug } });
  console.log(`Restaurant créé : ${restaurant.nom} (slug « ${slug} »).`);
}

async function attribuerRole(email: string, roleSaisi: string, slug?: string) {
  const role = z.enum([Role.GERANT, Role.SERVEUR, Role.CUISINE]).parse(roleSaisi?.toUpperCase());
  const utilisateur = await trouverParEmail(email);
  const restaurant = await trouverRestaurant(slug);
  const avant = await db.membre.findUnique({
    where: { utilisateurId_restaurantId_role: { utilisateurId: utilisateur.id, restaurantId: restaurant.id, role } },
  });

  // L'équipe fait partie de l'organisation Clerk du restaurant (le vrai rôle reste dans Membre).
  const clerk = getClerk();
  await clerk.organizations
    .createOrganizationMembership({
      organizationId: restaurant.clerkOrgId,
      userId: utilisateur.clerkUserId,
      role: role === Role.GERANT ? "org:admin" : "org:member",
    })
    .catch((erreur: unknown) => {
      // Déjà membre de l'organisation : rien à faire.
      if (!String((erreur as { errors?: { code?: string }[] }).errors?.[0]?.code).includes("already")) throw erreur;
    });

  await db.$transaction(async (tx) => {
    const membre = await tx.membre.upsert({
      where: { utilisateurId_restaurantId_role: { utilisateurId: utilisateur.id, restaurantId: restaurant.id, role } },
      update: { actif: true },
      create: { utilisateurId: utilisateur.id, restaurantId: restaurant.id, role },
    });
    await journaliser(
      {
        restaurantId: restaurant.id,
        auteurId: null,
        action: "role.attribue",
        cible: `Membre:${membre.id}`,
        avant: avant ? { role: avant.role, actif: avant.actif } : undefined,
        apres: { role, actif: true },
      },
      tx,
    );
  });
  console.log(`${utilisateur.nom || email} est maintenant ${role} chez ${restaurant.nom}.`);
}

async function nommerSuperAdmin(email: string) {
  const utilisateur = await trouverParEmail(email);
  await db.$transaction(async (tx) => {
    await tx.utilisateur.update({ where: { id: utilisateur.id }, data: { estSuperAdmin: true } });
    await journaliser(
      { restaurantId: null, auteurId: null, action: "superadmin.nomme", cible: `Utilisateur:${utilisateur.id}`, avant: { estSuperAdmin: utilisateur.estSuperAdmin }, apres: { estSuperAdmin: true } },
      tx,
    );
  });
  console.log(`${utilisateur.nom || email} a maintenant accès à l'espace super-admin.`);
}

async function afficherJeton(utilisateurId: string, restaurantId: string) {
  const jeton = await creerJetonConnexion({ utilisateurId, restaurantId, canal: CanalConnexion.QR_COMPTOIR, creeParId: null });
  const heure = jeton.expireLe.toLocaleTimeString("fr-FR", { timeZone: "Africa/Dakar", hour: "2-digit", minute: "2-digit" });
  console.log(`Lien de connexion (une seule utilisation, valable jusqu'à ${heure}) :\n${jeton.url}`);
}

async function creerClient(nom: string, telephone: string, slug?: string) {
  const restaurant = await trouverRestaurant(slug);
  const client = await creerCompteClient({ nom, telephone, restaurantId: restaurant.id, creeParId: null });
  console.log(`Client prêt : ${client.nom} (${client.telephone}) chez ${restaurant.nom}.`);
  await afficherJeton(client.id, restaurant.id);
}

async function nouveauJeton(telephoneSaisi: string, slug?: string) {
  const telephone = telephoneSenegal.parse(telephoneSaisi);
  const restaurant = await trouverRestaurant(slug);
  const client = await db.utilisateur.findFirstOrThrow({ where: { OR: [{ telephone }, { telephone2: telephone }] } });
  await afficherJeton(client.id, restaurant.id);
}

const [commande, ...args] = process.argv.slice(2);
const commandes: Record<string, () => Promise<void>> = {
  restaurant: () => creerRestaurant(args[0]),
  role: () => attribuerRole(args[0], args[1], args[2]),
  "super-admin": () => nommerSuperAdmin(args[0]),
  client: () => creerClient(args[0], args[1], args[2]),
  jeton: () => nouveauJeton(args[0], args[1]),
};

const action = commande ? commandes[commande] : undefined;
if (!action) {
  console.log("Commandes : restaurant, role, super-admin, client, jeton (voir l'en-tête de scripts/acces.ts).");
  process.exit(1);
}

action()
  .catch((erreur: unknown) => {
    console.error(erreur instanceof z.ZodError ? z.prettifyError(erreur) : erreur instanceof Error ? erreur.message : erreur);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

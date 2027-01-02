import "server-only";
import { Role, type OffreSaas, type Restaurant, type StatutRestaurant, type Utilisateur } from "@prisma/client";
import { getClerk } from "@/lib/clerk";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { finPeriode, MOIS_ESSAI } from "@/lib/admin/facturation";
import { slugifier } from "@/lib/admin/validation";
import { aujourdhui } from "@/lib/dates";
import { retirerAcces } from "@/lib/personnel/service";

/*
 * Gestion des restaurants par le super-admin (F-60, F-61). Seul endroit où l'identifiant du restaurant ne
 * vient pas de la session : l'appelant doit d'abord passer par exigerSuperAdmin().
 */

const codeClerk = (erreur: unknown) => String((erreur as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code ?? "");

/** Compte du gérant à partir de son email : retrouvé chez Clerk, ou créé. Il se connecte ensuite avec cet email. */
async function compteParEmail(email: string, nom: string): Promise<Utilisateur> {
  const { users } = getClerk();
  const { data } = await users.getUserList({ emailAddress: [email], limit: 10 });
  // Une adresse non vérifiée peut avoir été saisie par quelqu'un d'autre : elle ne donne jamais d'accès.
  const connu = data.find((u) => u.emailAddresses.some((e) => e.emailAddress.toLowerCase() === email && e.verification?.status === "verified"));
  const [prenom, ...reste] = nom.split(" ");
  const compte = connu ?? (await users.createUser({ emailAddress: [email], firstName: prenom, lastName: reste.join(" ") || undefined, skipPasswordRequirement: true }));
  return db.utilisateur.upsert({ where: { clerkUserId: compte.id }, update: {}, create: { clerkUserId: compte.id, nom, email } });
}

async function slugLibre(nom: string) {
  const base = slugifier(nom);
  const pris = new Set((await db.restaurant.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((r) => r.slug));
  let slug = base;
  for (let n = 2; pris.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

type Creation = { nom: string; offre: OffreSaas; nomGerant: string; email: string; auteurId: string };

/** Crée un restaurant et son premier gérant. Renvoie l'identifiant, ou null si le nom est déjà pris. */
export async function creerRestaurant({ nom, offre, nomGerant, email, auteurId }: Creation): Promise<string | null> {
  // Protège aussi d'un double envoi du formulaire.
  if ((await db.restaurant.count({ where: { nom: { equals: nom, mode: "insensitive" } } })) > 0) return null;

  const gerant = await compteParEmail(email, nomGerant);
  const slug = await slugLibre(nom);
  const { organizations } = getClerk();
  const organisation = await organizations.createOrganization({ name: nom });
  try {
    await organizations.createOrganizationMembership({ organizationId: organisation.id, userId: gerant.clerkUserId, role: "org:admin" });
    return await db.$transaction(async (tx) => {
      const restaurant = await tx.restaurant.create({ data: { nom, slug, offre, clerkOrgId: organisation.id, essaiJusquau: finPeriode(aujourdhui(), MOIS_ESSAI) } });
      const membre = await tx.membre.create({ data: { utilisateurId: gerant.id, restaurantId: restaurant.id, role: Role.GERANT } });
      await journaliser({ restaurantId: restaurant.id, auteurId, action: "restaurant.cree", cible: `Restaurant:${restaurant.id}`, apres: { nom, slug, offre } }, tx);
      await journaliser({ restaurantId: restaurant.id, auteurId, action: "role.attribue", cible: `Membre:${membre.id}`, avant: { role: null }, apres: { role: Role.GERANT } }, tx);
      return restaurant.id;
    });
  } catch (erreur) {
    // L'organisation vient d'être créée ici et ne sert à aucun restaurant : on ne la laisse pas traîner chez Clerk.
    await organizations.deleteOrganization(organisation.id).catch(() => console.error("Organisation Clerk sans restaurant", organisation.id));
    throw erreur;
  }
}

/** Ajoute un gérant à un restaurant. */
export async function ajouterGerant(restaurant: Pick<Restaurant, "id" | "clerkOrgId">, { nomGerant, email, auteurId }: Pick<Creation, "nomGerant" | "email" | "auteurId">): Promise<"ok" | "deja" | "complet"> {
  const gerant = await compteParEmail(email, nomGerant);
  const cle = { utilisateurId: gerant.id, restaurantId: restaurant.id, role: Role.GERANT };
  const avant = await db.membre.findUnique({ where: { utilisateurId_restaurantId_role: cle }, select: { actif: true } });
  if (avant?.actif) return "deja";

  try {
    await getClerk().organizations.createOrganizationMembership({ organizationId: restaurant.clerkOrgId, userId: gerant.clerkUserId, role: "org:admin" });
  } catch (erreur) {
    const code = codeClerk(erreur);
    if (/quota|limit/.test(code)) return "complet";
    if (!code.includes("already")) throw erreur;
  }
  await db.$transaction(async (tx) => {
    const membre = await tx.membre.upsert({ where: { utilisateurId_restaurantId_role: cle }, update: { actif: true }, create: cle });
    await journaliser({ restaurantId: restaurant.id, auteurId, action: "role.attribue", cible: `Membre:${membre.id}`, avant: { role: null }, apres: { role: Role.GERANT } }, tx);
  });
  return "ok";
}

/** Retire un gérant, sauf le dernier : un restaurant garde toujours quelqu'un pour le gérer. */
export async function retirerGerant(restaurant: Pick<Restaurant, "id" | "clerkOrgId">, membreId: string, auteurId: string): Promise<boolean> {
  const autres = await db.membre.count({ where: { restaurantId: restaurant.id, role: Role.GERANT, actif: true, id: { not: membreId } } });
  if (autres === 0) return false;
  return retirerAcces({ restaurant, auteurId }, membreId, [Role.GERANT]);
}

/** Corrige le nom et l'adresse d'un restaurant. L'adresse courte (slug) ne change pas : elle sert dans les liens. */
export async function modifierRestaurant(restaurantId: string, { nom, adresse }: { nom: string; adresse: string | null }, auteurId: string): Promise<"ok" | "nomPris"> {
  if ((await db.restaurant.count({ where: { id: { not: restaurantId }, nom: { equals: nom, mode: "insensitive" } } })) > 0) return "nomPris";
  return db.$transaction(async (tx): Promise<"ok"> => {
    const avant = await tx.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { nom: true, adresse: true } });
    if (avant.nom === nom && avant.adresse === adresse) return "ok";
    await tx.restaurant.update({ where: { id: restaurantId }, data: { nom, adresse } });
    await journaliser({ restaurantId, auteurId, action: "restaurant.profil_modifie", cible: `Restaurant:${restaurantId}`, avant, apres: { nom, adresse } }, tx);
    return "ok";
  });
}

/** Change l'offre (F-61). Un restaurant au-dessus de la limite garde ses abonnés, mais n'en ajoute plus. */
export async function changerOffre(restaurantId: string, offre: OffreSaas, auteurId: string) {
  await db.$transaction(async (tx) => {
    const { offre: avant } = await tx.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { offre: true } });
    if (avant === offre) return;
    await tx.restaurant.update({ where: { id: restaurantId }, data: { offre } });
    await journaliser({ restaurantId, auteurId, action: "restaurant.offre_changee", cible: `Restaurant:${restaurantId}`, avant: { offre: avant }, apres: { offre } }, tx);
  });
}

/**
 * Suspend ou réactive un restaurant (F-60). Rien n'est effacé : les gardes de lib/auth/espaces.ts relisent le
 * statut à chaque page et à chaque scan, l'accès s'arrête donc au clic suivant.
 */
export async function changerStatut(restaurantId: string, statut: StatutRestaurant, motif: string | null, auteurId: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.restaurant.updateMany({ where: { id: restaurantId, statut: { not: statut } }, data: { statut } });
    if (count === 0) return;
    const action = statut === "SUSPENDU" ? "restaurant.suspendu" : "restaurant.reactive";
    await journaliser({ restaurantId, auteurId, action, cible: `Restaurant:${restaurantId}`, apres: { statut, motif } }, tx);
  });
}

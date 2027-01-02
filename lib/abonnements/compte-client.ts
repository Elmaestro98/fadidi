import "server-only";
import { Role } from "@prisma/client";
import { journaliser } from "@/lib/audit";
import { compteOuvertAilleurs, peutEtreDansEquipe } from "@/lib/auth/jetons";
import { fermerSessions } from "@/lib/auth/sessions";
import { getClerk } from "@/lib/clerk";
import { db } from "@/lib/db";

type Demande = { restaurantId: string; auteurId: string; clientId: string };

/**
 * Le client, s'il l'est bien dans CE restaurant et si ce gérant a le droit de toucher à son compte.
 * Le compte d'un gérant, d'un super-admin, de l'équipe d'un autre restaurant ou ouvert ailleurs est protégé : changer son
 * numéro ou fermer ses sessions depuis ici toucherait un espace qui n'est pas celui de ce gérant.
 */
async function lireClient({ restaurantId, clientId }: Demande) {
  const membre = await db.membre.findFirst({
    where: { utilisateurId: clientId, restaurantId, role: Role.CLIENT },
    select: { utilisateur: { select: { id: true, clerkUserId: true } } },
  });
  if (!membre || (await compteOuvertAilleurs(clientId, restaurantId))) return null;
  return (await peutEtreDansEquipe(clientId, restaurantId)) ? membre.utilisateur : null;
}

/** Change les numéros d'un client, et son nom s'il est donné, après vérification de la personne par le gérant (F-14). */
export async function changerNumeros(demande: Demande, numeros: { nom?: string; telephone: string; telephone2: string | null }): Promise<"ok" | "protege" | "pris"> {
  const client = await lireClient(demande);
  if (!client) return "protege";
  const { restaurantId, auteurId } = demande;
  const voulus = [numeros.telephone, numeros.telephone2].filter((n) => n !== null);

  return db.$transaction(async (tx) => {
    // Un numéro peut être principal chez l'un et second chez l'autre : la base ne le vérifie pas entre ses
    // deux colonnes. Le verrou fait passer les changements de numéro un par un.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('numeros'))`;
    const pris = await tx.utilisateur.count({
      where: { id: { not: client.id }, OR: [{ telephone: { in: voulus } }, { telephone2: { in: voulus } }] },
    });
    if (pris > 0) return "pris";
    const avant = await tx.utilisateur.findUniqueOrThrow({ where: { id: client.id }, select: { nom: true, telephone: true, telephone2: true } });
    const nomChange = numeros.nom !== undefined && numeros.nom !== avant.nom;
    if (!nomChange && avant.telephone === numeros.telephone && avant.telephone2 === numeros.telephone2) return "ok";
    await tx.utilisateur.update({ where: { id: client.id }, data: numeros });
    await journaliser({ restaurantId, auteurId, action: nomChange ? "client.modifie" : "client.numeros_changes", cible: `Utilisateur:${client.id}`, avant, apres: numeros }, tx);
    return "ok";
  });
}

/**
 * Téléphone perdu ou volé (F-55). Clerk ne dit pas quelle session est sur quel téléphone : on bloque donc
 * tous les appareils du client et on ferme toutes ses sessions, puis il se reconnecte au comptoir.
 * « incomplet » : les QR sont bloqués mais une session a pu rester ouverte ; l'action peut être relancée.
 */
export async function bloquerTelephones(demande: Demande): Promise<"ok" | "protege" | "incomplet"> {
  const client = await lireClient(demande);
  if (!client) return "protege";
  const { restaurantId, auteurId } = demande;
  const maintenant = new Date();

  const jetons = await db.$transaction(async (tx) => {
    const { count } = await tx.appareilClient.updateMany({
      where: { utilisateurId: client.id, revoqueLe: null },
      data: { revoqueLe: maintenant, revoqueParId: auteurId, versionGraine: { increment: 1 } },
    });
    const enAttente = { utilisateurId: client.id, utiliseLe: null, annuleLe: null };
    const liste = await tx.jetonConnexion.findMany({ where: enAttente, select: { clerkTokenId: true } });
    await tx.jetonConnexion.updateMany({ where: enAttente, data: { annuleLe: maintenant } });
    await journaliser({ restaurantId, auteurId, action: "client.telephones_bloques", cible: `Utilisateur:${client.id}`, apres: { appareils: count } }, tx);
    return liste;
  });

  // Les liens de connexion en attente : un échec veut dire « déjà utilisé ou expiré ».
  await Promise.allSettled(jetons.map((j) => getClerk().signInTokens.revokeSignInToken(j.clerkTokenId)));
  try {
    await fermerSessions(client.clerkUserId);
    return "ok";
  } catch (erreur) {
    console.error("Fermeture des sessions impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return "incomplet";
  }
}

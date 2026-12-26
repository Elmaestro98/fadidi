"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { memeNom } from "@/lib/abonnements/validation";
import { creerUtilisateur } from "@/lib/auth/clients";
import { exigerEquipe } from "@/lib/auth/espaces";
import { peutEtreDansEquipe } from "@/lib/auth/jetons";
import { db } from "@/lib/db";
import { donnerRole, retirerAcces } from "@/lib/personnel/service";
import { ROLES_EQUIPE, schemaPersonnel } from "@/lib/personnel/validation";
import { remettreQr, type ResultatQr } from "@/lib/qr/connexion";

export type EtatPersonnel = {
  erreurs?: Partial<Record<string, string>>;
  message?: string;
  /** Le numéro existe sous un autre nom : le gérant doit confirmer ce numéro précis. */
  confirmation?: { telephone: string; message: string };
} | null;

const identifiant = z.string().min(1).max(64);

/** Ajoute un serveur ou un compte de cuisine (F-46), puis affiche son QR de connexion. */
export async function ajouterPersonne(_etat: EtatPersonnel, donnees: FormData): Promise<EtatPersonnel> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("personnel");

  const lecture = schemaPersonnel.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of lecture.error.issues) {
      const champ = issue.path[0];
      if (champ === "nom" || champ === "telephone" || champ === "role") erreurs[champ] ??= t(`erreurs.${champ}`);
    }
    return { erreurs, message: t("erreurs.general") };
  }
  const { nom, role, telephone, numeroConfirme } = lecture.data;

  const existant = await db.utilisateur.findFirst({
    where: telephone
      ? { OR: [{ telephone }, { telephone2: telephone }] }
      : // Tablette sans numéro : un double envoi ne doit pas créer deux comptes du même nom.
        { nom, telephone: null, email: null, membres: { some: { restaurantId: restaurant.id, role: Role.CUISINE, actif: true } } },
    select: { id: true, nom: true, membres: { where: { restaurantId: restaurant.id }, select: { id: true } } },
  });
  if (existant && !(await peutEtreDansEquipe(existant.id, restaurant.id))) return { message: t("erreurs.refuse") };
  if (existant && telephone && !memeNom(existant.nom, nom) && numeroConfirme !== telephone) {
    // Le nom n'est montré que si la personne est déjà connue de CE restaurant (règle absolue 1).
    const message = existant.membres.length > 0 ? t("confirmation.connu", { nom: existant.nom }) : t("confirmation.autre");
    return { message: t("erreurs.confirmer"), confirmation: { telephone, message } };
  }

  let resultat: Awaited<ReturnType<typeof donnerRole>>;
  try {
    const personne = existant ?? (await creerUtilisateur({ nom, telephone }));
    resultat = await donnerRole({ restaurant, auteurId: utilisateur.id }, personne.id, role);
  } catch (erreur) {
    console.error("Ajout à l'équipe impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { message: t("erreurs.compte") };
  }
  if (!resultat.ok) return { message: t(`erreurs.${resultat.raison}`) };

  revalidatePath("/staff");
  redirect(`/staff/${resultat.membreId}/connect`);
}

/** Serveur ou cuisinier actif du restaurant de la session, ou null. */
async function lireMembre(restaurantId: string, membreId: string) {
  return db.membre.findFirst({
    where: { id: identifiant.parse(membreId), restaurantId, actif: true, role: { in: [Role.SERVEUR, Role.CUISINE] } },
    select: { utilisateurId: true },
  });
}

/** QR de connexion d'un membre de l'équipe (F-46). Annule le précédent. */
export async function creerQrEquipe(membreId: string): Promise<ResultatQr> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const membre = await lireMembre(restaurant.id, membreId);
  if (!membre) return { ok: false, raison: "erreur" };
  if (!(await peutEtreDansEquipe(membre.utilisateurId, restaurant.id))) return { ok: false, raison: "equipe" };
  return remettreQr(membre.utilisateurId, restaurant.id, utilisateur.id);
}

/** Passe une personne de la salle à la cuisine, ou l'inverse. */
export async function changerRole(membreId: string, role: string): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const nouveau = z.enum(ROLES_EQUIPE).parse(role);
  const membre = await lireMembre(restaurant.id, membreId);
  if (membre) await donnerRole({ restaurant, auteurId: utilisateur.id }, membre.utilisateurId, nouveau);
  revalidatePath("/staff");
}

/** Retire l'accès d'un serveur ou de la cuisine (F-46). */
export async function retirer(membreId: string): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  await retirerAcces({ restaurant, auteurId: utilisateur.id }, identifiant.parse(membreId));
  revalidatePath("/staff");
}

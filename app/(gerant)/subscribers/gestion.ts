"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { changerNumeros } from "@/lib/abonnements/compte-client";
import { schemaAjout, schemaModification } from "@/lib/abonnements/numeros-validation";
import { remettreClient, retirerClient } from "@/lib/abonnements/retrait";
import { memeNom } from "@/lib/abonnements/validation";
import { creerCompteClient } from "@/lib/auth/clients";
import { exigerEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { signalerChangement } from "@/lib/stats/direct";

type Champ = "nom" | "telephone" | "telephone2";
export type EtatAbonne = {
  ok: boolean;
  message?: string;
  erreurs?: Partial<Record<Champ, string>>;
  /** Numéro connu sous un autre nom : le gérant doit confirmer ce numéro précis. */
  aConfirmer?: string;
  /** Client ajouté : la fenêtre ouvre sa fiche. */
  id?: string;
};

const identifiant = z.string().min(1).max(64);

async function refuserSaisie(erreur: z.ZodError): Promise<EtatAbonne> {
  const t = await getTranslations("abonne.erreurs");
  const erreurs: EtatAbonne["erreurs"] = {};
  for (const issue of erreur.issues) {
    const champ = issue.path[0];
    if (champ === "nom") erreurs.nom ??= t("nom");
    else if (champ === "telephone" || champ === "telephone2") erreurs[champ] ??= t(issue.message === "identiques" ? "identiques" : "numero");
  }
  return { ok: false, message: t("general"), erreurs };
}

/** Ajoute un client sans lui vendre d'abonnement. */
export async function ajouterAbonne(donnees: FormData): Promise<EtatAbonne> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("abonne");
  const lecture = schemaAjout.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return refuserSaisie(lecture.error);
  const { nom, telephone, numeroConfirme } = lecture.data;

  const existant = await db.utilisateur.findFirst({
    where: { OR: [{ telephone }, { telephone2: telephone }] },
    select: { nom: true, membres: { where: { restaurantId: restaurant.id, role: Role.CLIENT }, select: { actif: true } } },
  });
  // Le nom n'est montré que s'il s'agit déjà d'un client de CE restaurant (règle absolue 1).
  const ici = existant?.membres.at(0);
  if (existant && ici?.actif) return { ok: false, message: t("erreurs.deja", { nom: existant.nom }) };
  if (existant && !memeNom(existant.nom, nom) && numeroConfirme !== telephone) {
    return { ok: false, message: ici ? t("confirmer.retire", { nom: existant.nom }) : t("confirmer.autre"), aConfirmer: telephone };
  }

  let id: string;
  try {
    ({ id } = await creerCompteClient({ nom, telephone, restaurantId: restaurant.id, creeParId: utilisateur.id }));
  } catch (erreur) {
    console.error("Création du compte client impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { ok: false, message: t("erreurs.compte") };
  }
  return { ...terminer(restaurant.clerkOrgId), id };
}

/** Change le nom et les numéros d'un client du restaurant. */
export async function modifierAbonne(clientId: string, donnees: FormData): Promise<EtatAbonne> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const lecture = schemaModification.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return refuserSaisie(lecture.error);
  const resultat = await changerNumeros({ restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: identifiant.parse(clientId) }, lecture.data);
  if (resultat !== "ok") return { ok: false, message: (await getTranslations("abonne.erreurs"))(resultat) };
  return terminer(restaurant.clerkOrgId);
}

/** Retire le client de la liste, sans rien supprimer. */
export async function retirerAbonne(clientId: string): Promise<EtatAbonne> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const resultat = await retirerClient({ restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: identifiant.parse(clientId) });
  if (resultat !== "ok") return { ok: false, message: (await getTranslations("abonne.erreurs"))(resultat) };
  return terminer(restaurant.clerkOrgId);
}

export async function remettreAbonne(clientId: string): Promise<EtatAbonne> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const resultat = await remettreClient({ restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: identifiant.parse(clientId) });
  if (resultat !== "ok") return { ok: false, message: (await getTranslations("abonne.erreurs"))(resultat) };
  return terminer(restaurant.clerkOrgId);
}

function terminer(clerkOrgId: string): EtatAbonne {
  signalerChangement(clerkOrgId);
  revalidatePath("/subscribers", "layout");
  return { ok: true };
}

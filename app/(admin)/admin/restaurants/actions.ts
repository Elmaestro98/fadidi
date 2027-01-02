"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { schemaEssai, schemaPaiementSaas } from "@/lib/admin/facturation";
import { annulerPaiementSaas, enregistrerPaiementSaas, fixerEssai } from "@/lib/admin/paiements";
import { ajouterGerant, changerOffre, changerStatut, creerRestaurant, modifierRestaurant, retirerGerant } from "@/lib/admin/restaurants";
import { ajouterNote, changerContact, reglerNote } from "@/lib/admin/suivi-commercial";
import { schemaContact, schemaGerant, schemaModifRestaurant, schemaMotif, schemaNote, schemaOffre, schemaRestaurant } from "@/lib/admin/validation";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { db } from "@/lib/db";

export type EtatAdmin = { erreurs?: Partial<Record<string, string>>; message?: string; ok?: boolean } | null;

const identifiant = z.string().min(1).max(64);
const CHAMPS = ["nom", "nomGerant", "email", "offre", "adresse", "motif", "mois", "montant", "moyen", "reference", "recuLe", "debut", "essai", "contactNom", "telephone", "texte", "rappel"] as const;

async function traduireErreurs(erreur: z.ZodError): Promise<EtatAdmin> {
  const t = await getTranslations("admin.erreurs");
  const erreurs: Record<string, string> = {};
  for (const issue of erreur.issues) {
    const champ = CHAMPS.find((c) => c === issue.path[0]);
    if (champ) erreurs[champ] ??= t(champ);
  }
  return { erreurs, message: t("general") };
}

const trouver = (id: string) => db.restaurant.findUniqueOrThrow({ where: { id: identifiant.parse(id) }, select: { id: true, clerkOrgId: true } });

/** Crée un restaurant et le compte de son gérant (F-60). */
export async function creer(_etat: EtatAdmin, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const t = await getTranslations("admin.erreurs");
  const lecture = schemaRestaurant.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);

  let id: string | null;
  try {
    id = await creerRestaurant({ ...lecture.data, auteurId: admin.id });
  } catch (erreur) {
    console.error("Création du restaurant impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { message: t("creation") };
  }
  if (!id) return { erreurs: { nom: t("nomPris") }, message: t("general") };
  revalidatePath("/admin", "layout");
  redirect(`/admin/restaurants/${id}`);
}

export async function ajouterUnGerant(restaurantId: string, _etat: EtatAdmin, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const t = await getTranslations("admin");
  const lecture = schemaGerant.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  const restaurant = await trouver(restaurantId);
  try {
    const resultat = await ajouterGerant(restaurant, { ...lecture.data, auteurId: admin.id });
    if (resultat !== "ok") return { message: t(`erreurs.${resultat}`) };
  } catch (erreur) {
    console.error("Ajout du gérant impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { message: t("erreurs.compte") };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: t("gerantAjoute", { email: lecture.data.email }) };
}

export async function retirerUnGerant(restaurantId: string, membreId: string): Promise<void> {
  const admin = await exigerSuperAdmin();
  await retirerGerant(await trouver(restaurantId), identifiant.parse(membreId), admin.id);
  revalidatePath("/admin", "layout");
}

export async function choisirOffre(restaurantId: string, donnees: FormData): Promise<void> {
  const admin = await exigerSuperAdmin();
  await changerOffre(identifiant.parse(restaurantId), schemaOffre.parse(donnees.get("offre")), admin.id);
  revalidatePath("/admin", "layout");
}

export async function modifier(restaurantId: string, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const lecture = schemaModifRestaurant.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  const t = await getTranslations("admin.erreurs");
  if ((await modifierRestaurant(identifiant.parse(restaurantId), lecture.data, admin.id)) === "nomPris") return { erreurs: { nom: t("nomPris") }, message: t("general") };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Le motif est obligatoire : il reste au journal. */
export async function suspendre(restaurantId: string, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const lecture = z.object({ motif: schemaMotif }).safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  await changerStatut(identifiant.parse(restaurantId), "SUSPENDU", lecture.data.motif, admin.id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function reactiver(restaurantId: string): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  await changerStatut(identifiant.parse(restaurantId), "ACTIF", null, admin.id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Note un paiement reçu d'un restaurant. Fadidi n'encaisse rien. */
export async function enregistrerPaiement(restaurantId: string, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const lecture = schemaPaiementSaas.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  const t = await getTranslations("admin.erreurs");
  if ((await enregistrerPaiementSaas(identifiant.parse(restaurantId), lecture.data, admin.id)) === "chevauche") return { erreurs: { debut: t("chevauche") }, message: t("general") };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function annulerPaiement(restaurantId: string, paiementId: string, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const lecture = z.object({ motif: schemaMotif }).safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  await annulerPaiementSaas(identifiant.parse(restaurantId), identifiant.parse(paiementId), lecture.data.motif, admin.id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function changerEssai(restaurantId: string, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const lecture = schemaEssai.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  await fixerEssai(identifiant.parse(restaurantId), lecture.data.essai, admin.id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function modifierContact(restaurantId: string, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const lecture = schemaContact.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  await changerContact(identifiant.parse(restaurantId), lecture.data, admin.id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function ecrireNote(restaurantId: string, donnees: FormData): Promise<EtatAdmin> {
  const admin = await exigerSuperAdmin();
  const lecture = schemaNote.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return traduireErreurs(lecture.error);
  await ajouterNote(identifiant.parse(restaurantId), lecture.data, admin.id);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function rangerNote(restaurantId: string, noteId: string, reglee: boolean) {
  await exigerSuperAdmin();
  await reglerNote(identifiant.parse(restaurantId), identifiant.parse(noteId), z.boolean().parse(reglee));
  revalidatePath("/admin", "layout");
}

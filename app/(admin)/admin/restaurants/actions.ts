"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { ajouterGerant, changerOffre, changerStatut, creerRestaurant, retirerGerant } from "@/lib/admin/restaurants";
import { schemaGerant, schemaMotif, schemaOffre, schemaRestaurant } from "@/lib/admin/validation";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { db } from "@/lib/db";

export type EtatAdmin = { erreurs?: Partial<Record<string, string>>; message?: string; ok?: boolean } | null;

const identifiant = z.string().min(1).max(64);
const CHAMPS = ["nom", "nomGerant", "email", "offre"] as const;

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

/** Le motif est obligatoire : il reste au journal. */
export async function suspendre(restaurantId: string, donnees: FormData): Promise<void> {
  const admin = await exigerSuperAdmin();
  const motif = schemaMotif.safeParse(donnees.get("motif"));
  if (!motif.success) return;
  await changerStatut(identifiant.parse(restaurantId), "SUSPENDU", motif.data, admin.id);
  revalidatePath("/admin", "layout");
}

export async function reactiver(restaurantId: string): Promise<void> {
  const admin = await exigerSuperAdmin();
  await changerStatut(identifiant.parse(restaurantId), "ACTIF", null, admin.id);
  revalidatePath("/admin", "layout");
}

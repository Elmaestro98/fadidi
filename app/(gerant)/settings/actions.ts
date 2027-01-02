"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { journaliser } from "@/lib/audit";
import { exigerEquipe } from "@/lib/auth/espaces";
import { getClerk } from "@/lib/clerk";
import { db } from "@/lib/db";
import { lireCouleurs, lireFormulaire, lireHoraires, schemaProfil } from "@/lib/restaurant/profil";

export type EtatProfil = { ok: boolean; message: string; erreurs?: Partial<Record<string, string>> } | null;

/** Enregistre le profil du restaurant de la session (F-47). */
export async function enregistrerProfil(_etat: EtatProfil, donnees: FormData): Promise<EtatProfil> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("reglages");

  const lecture = schemaProfil.safeParse(lireFormulaire(donnees));
  if (!lecture.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of lecture.error.issues) {
      // « horaires.MIDI.debut » et « horaires.MIDI » s'affichent au même endroit : sous le service.
      const champ = issue.path[0] === "horaires" ? String(issue.path[1]) : String(issue.path[0]);
      erreurs[champ] ??= t(`erreurs.${issue.message}` as Parameters<typeof t>[0]);
    }
    return { ok: false, message: t("erreurs.general"), erreurs };
  }

  const { nom, adresse, whatsapp, horaires, couleurs } = lecture.data;
  const avant = { nom: restaurant.nom, adresse: restaurant.adresse, whatsapp: restaurant.whatsapp, horaires: lireHoraires(restaurant.horaires), couleurs: lireCouleurs(restaurant.couleurs) };
  await db.$transaction(async (tx) => {
    await tx.restaurant.update({ where: { id: restaurant.id }, data: { nom, adresse, whatsapp, horaires, couleurs } });
    await journaliser({ restaurantId: restaurant.id, auteurId: utilisateur.id, action: "restaurant.profil_modifie", cible: `Restaurant:${restaurant.id}`, avant, apres: lecture.data }, tx);
  });

  // Le nom apparaît aussi au choix du restaurant après la connexion (Clerk). Sans gravité si l'appel échoue.
  if (nom !== restaurant.nom) {
    await getClerk()
      .organizations.updateOrganization(restaurant.clerkOrgId, { name: nom })
      .catch(() => console.error("Nom du restaurant non recopié chez Clerk"));
  }

  revalidatePath("/", "layout");
  return { ok: true, message: t("enregistre") };
}

/** Met la page publique du restaurant en ligne, ou la retire. Le lien reste le même. */
export async function publierPage(enLigne: unknown): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const pagePublique = z.boolean().parse(enLigne);
  await db.$transaction(async (tx) => {
    await tx.restaurant.update({ where: { id: restaurant.id }, data: { pagePublique } });
    await journaliser({ restaurantId: restaurant.id, auteurId: utilisateur.id, action: "restaurant.page_publique", cible: `Restaurant:${restaurant.id}`, avant: { enLigne: restaurant.pagePublique }, apres: { enLigne: pagePublique } }, tx);
  });
  revalidatePath("/settings");
  revalidatePath("/menu");
}

"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { corrigerCompteur } from "@/lib/abonnements/correction";
import { schemaCorrection } from "@/lib/abonnements/correction-validation";

export type EtatCorrection = {
  erreurs?: { sens?: string; nombre?: string; motif?: string };
  message?: string;
  /** Message de réussite, déjà traduit. */
  succes?: string;
} | null;

const identifiant = z.string().min(1).max(64);

/** Corrige le compteur d'un abonnement du restaurant, avec motif obligatoire (F-45). */
export async function enregistrerCorrection(abonnementId: string, cle: string, _etat: EtatCorrection, donnees: FormData): Promise<EtatCorrection> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("correction");

  const lecture = schemaCorrection.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: NonNullable<EtatCorrection>["erreurs"] = {};
    for (const issue of lecture.error.issues) {
      const champ = issue.path[0];
      if (champ === "sens" || champ === "nombre" || champ === "motif") erreurs[champ] ??= t(`erreurs.${champ}`);
    }
    return { erreurs, message: t("erreurs.general") };
  }

  const restants = await corrigerCompteur({
    cle: z.uuid().parse(cle),
    restaurantId: restaurant.id,
    auteurId: utilisateur.id,
    abonnementId: identifiant.parse(abonnementId),
    ...lecture.data,
  });
  if (restants === null) return { message: t("erreurs.impossible") };

  revalidatePath("/subscribers", "layout");
  return { succes: t("succes", { n: restants }) };
}

"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { annulerAbonnement } from "@/lib/abonnements/annulation";
import { schemaAnnulation } from "@/lib/abonnements/annulation-validation";
import { exigerEquipe } from "@/lib/auth/espaces";
import { signalerChangement } from "@/lib/stats/direct";

export type EtatAnnulation = { ok: boolean; message?: string; erreurs?: { motif?: string; montant?: string } };

/** Annule un abonnement du restaurant, avec motif et éventuel remboursement (cahier 5.2). */
export async function annuler(abonnementId: string, donnees: FormData): Promise<EtatAnnulation> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("annulation.erreurs");
  const lecture = schemaAnnulation.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: NonNullable<EtatAnnulation["erreurs"]> = {};
    for (const issue of lecture.error.issues) {
      const champ = issue.path[0];
      if (champ === "motif" || champ === "montant") erreurs[champ] ??= t(champ);
    }
    return { ok: false, message: t("general"), erreurs };
  }

  const resultat = await annulerAbonnement({ restaurantId: restaurant.id, auteurId: utilisateur.id, abonnementId: z.string().min(1).max(64).parse(abonnementId), ...lecture.data });
  if (resultat === "trop") return { ok: false, message: t("general"), erreurs: { montant: t("trop") } };
  if (resultat === "impossible") return { ok: false, message: t("impossible") };
  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/subscribers", "layout");
  return { ok: true };
}

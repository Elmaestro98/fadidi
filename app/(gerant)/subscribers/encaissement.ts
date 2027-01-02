"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { encaisserReste } from "@/lib/abonnements/encaissement";
import { schemaVersement } from "@/lib/abonnements/reste";
import { exigerEquipe } from "@/lib/auth/espaces";
import { signalerChangement } from "@/lib/stats/direct";

export type EtatVersement = { ok: boolean; message?: string; erreurs?: { montant?: string; reference?: string } };

/** Note ce qu'un client verse sur un abonnement pas entièrement payé. */
export async function encaisser(cle: string, abonnementId: string, donnees: FormData): Promise<EtatVersement> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("encaissement.erreurs");
  const lecture = schemaVersement.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: NonNullable<EtatVersement["erreurs"]> = {};
    for (const issue of lecture.error.issues) {
      const champ = issue.path[0];
      if (champ === "montant" || champ === "reference") erreurs[champ] ??= t(champ);
    }
    return { ok: false, message: t("general"), erreurs };
  }
  const { moyen, reference, montant } = lecture.data;
  const resultat = await encaisserReste({
    cle: z.uuid().parse(cle), restaurantId: restaurant.id, auteurId: utilisateur.id, abonnementId: z.string().min(1).max(64).parse(abonnementId),
    montant, moyen, reference: moyen === "ESPECES" ? null : reference,
  });
  if (resultat === "trop") return { ok: false, message: t("general"), erreurs: { montant: t("trop") } };
  if (resultat === "impossible") return { ok: false, message: t("impossible") };
  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/subscribers", "layout");
  return { ok: true };
}

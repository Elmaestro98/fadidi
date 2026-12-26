"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { annulerRepas } from "@/lib/scan/annulation";
import { schemaAnnulation } from "@/lib/scan/annulation-validation";
import { signalerChangement } from "@/lib/stats/direct";

export type EtatAnnulation = { message: string } | null;

/** Annule un repas validé par ce serveur il y a moins de 5 minutes, avec motif (F-24). */
export async function annuler(repasId: string, _etat: EtatAnnulation, donnees: FormData): Promise<EtatAnnulation> {
  const { utilisateur, restaurant } = await exigerEquipe("serveur");
  const t = await getTranslations("repasServis");
  const lecture = schemaAnnulation.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return { message: t(lecture.error.issues[0].path[0] === "precision" ? "erreurs.precision" : "erreurs.motif") };

  const { motif, precision } = lecture.data;
  const texte = t("motifEcrit", { motif: motif === "autre" ? precision : t(`motifs.${motif}`) });
  const resultat = await annulerRepas({ restaurantId: restaurant.id, serveurId: utilisateur.id, repasId: z.string().min(1).max(64).parse(repasId), motif: texte });
  if (resultat === "ok") signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/today");
  return resultat === "ok" ? null : { message: t(`erreurs.${resultat}`) };
}

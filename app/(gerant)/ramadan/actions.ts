"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { lireFormulaireRamadan, schemaPeriode } from "@/lib/ramadan/regles";
import { annulerPeriode, enregistrerPeriode, lirePeriodeOuverte } from "@/lib/ramadan/service";

export type EtatRamadan = { ok: boolean; message: string; erreurs?: Partial<Record<string, string>> } | null;

export async function enregistrerRamadan(_etat: EtatRamadan, donnees: FormData): Promise<EtatRamadan> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("ramadan");
  const actuelle = await lirePeriodeOuverte(restaurant.id);
  const lecture = schemaPeriode(actuelle?.dateDebut ?? null).safeParse(lireFormulaireRamadan(donnees));
  if (!lecture.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of lecture.error.issues) {
      const champ = String(issue.path[0] === "horaires" ? issue.path[1] : issue.path[0]);
      erreurs[champ] ??= t(`erreurs.${issue.message}` as Parameters<typeof t>[0]);
    }
    return { ok: false, message: t("erreurs.general"), erreurs };
  }
  await enregistrerPeriode({ restaurantId: restaurant.id, auteurId: utilisateur.id }, lecture.data);
  revalidatePath("/ramadan");
  return { ok: true, message: t("enregistre") };
}

export async function annulerRamadan(id: string) {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  await annulerPeriode({ restaurantId: restaurant.id, auteurId: utilisateur.id }, z.string().min(1).max(64).parse(id));
  revalidatePath("/ramadan");
}

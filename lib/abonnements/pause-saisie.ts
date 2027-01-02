import "server-only";
import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { schemaPause, type EtatPause } from "@/lib/abonnements/pause-regles";
import { aujourdhui } from "@/lib/dates";

/** Lit le formulaire d'une pause, le même pour le gérant et pour le client (F-10). */
export async function lireSaisiePause(donnees: FormData): Promise<{ ok: true; saisie: z.output<ReturnType<typeof schemaPause>> } | { ok: false; etat: EtatPause }> {
  const lecture = schemaPause(aujourdhui()).safeParse(Object.fromEntries(donnees));
  if (lecture.success) return { ok: true, saisie: lecture.data };
  const t = await getTranslations("pause.erreurs");
  const erreurs: NonNullable<EtatPause["erreurs"]> = {};
  for (const issue of lecture.error.issues) {
    const champ = issue.path[0];
    if (champ === "dateDebut" || champ === "dateFin" || champ === "motif") erreurs[champ] ??= t(issue.message as "dateDebut");
  }
  return { ok: false, etat: { ok: false, message: t("general"), erreurs } };
}

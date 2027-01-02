"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { demanderPause, oublierDemandePause } from "@/lib/abonnements/demandes-pause";
import type { EtatPause } from "@/lib/abonnements/pause-regles";
import { lireSaisiePause } from "@/lib/abonnements/pause-saisie";
import { exigerClient } from "@/lib/auth/espaces";
import { formaterDate } from "@/lib/format";
import { prevenirGerants } from "@/lib/notifications/gerants";
import { signalerChangement } from "@/lib/stats/direct";

const identifiant = z.string().min(1).max(64);

/** Restaurant du client, parmi ceux de sa session (règle absolue 1). */
async function lireSession(restaurantId: string) {
  const { utilisateur, restaurants } = await exigerClient();
  return { utilisateur, restaurant: restaurants.find((r) => r.id === identifiant.parse(restaurantId)) };
}

/** Le client demande une pause ; son gérant est prévenu et décide (F-10). */
export async function envoyerDemandePause(restaurantId: string, donnees: FormData): Promise<EtatPause> {
  const { utilisateur, restaurant } = await lireSession(restaurantId);
  const tErreurs = await getTranslations("pause.erreurs");
  if (!restaurant) return { ok: false, message: tErreurs("introuvable") };
  const lecture = await lireSaisiePause(donnees);
  if (!lecture.ok) return lecture.etat;
  const { saisie } = lecture;
  const resultat = await demanderPause(utilisateur.id, restaurant.id, saisie);
  if (!resultat.ok) return { ok: false, message: tErreurs(resultat.raison) };

  signalerChangement(restaurant.clerkOrgId);
  const t = await getTranslations("notifications.demandePause");
  const corps = t("corps", { nom: utilisateur.nom, debut: formaterDate(saisie.dateDebut), fin: formaterDate(saisie.dateFin) });
  after(() =>
    prevenirGerants(restaurant.id, { titre: t("titre"), corps, page: `/subscribers/${utilisateur.id}`, sujet: `pause:${utilisateur.id}` }).catch(() => console.error("Demande de pause : gérants non prévenus")),
  );
  revalidatePath("/profile");
  return { ok: true };
}

/** Le client retire sa demande, tant qu'elle n'est pas acceptée. */
export async function retirerDemandePause(restaurantId: string): Promise<void> {
  const { utilisateur, restaurant } = await lireSession(restaurantId);
  if (!restaurant) return;
  await oublierDemandePause(restaurant.id, utilisateur.id);
  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/profile");
}

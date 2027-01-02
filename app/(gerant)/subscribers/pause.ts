"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { oublierDemandePause, refuserDemandePause, trouverDemandePause } from "@/lib/abonnements/demandes-pause";
import { arreterPause, mettreClientEnPause, mettreEnPause } from "@/lib/abonnements/pause";
import type { EtatPause } from "@/lib/abonnements/pause-regles";
import { lireSaisiePause } from "@/lib/abonnements/pause-saisie";
import { exigerEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { formaterDate } from "@/lib/format";
import { envoyer } from "@/lib/notifications/envoi";
import { signalerChangement } from "@/lib/stats/direct";

const identifiant = z.string().min(1).max(64);

/** Met en pause un abonnement du restaurant (F-10). */
export async function creerPause(abonnementId: string, donnees: FormData): Promise<EtatPause> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const lecture = await lireSaisiePause(donnees);
  if (!lecture.ok) return lecture.etat;
  const id = identifiant.parse(abonnementId);
  const resultat = await mettreEnPause({ restaurantId: restaurant.id, auteurId: utilisateur.id }, id, lecture.saisie);
  if (!resultat.ok) return { ok: false, message: (await getTranslations("pause.erreurs"))(resultat.raison) };
  // Une demande du client n'a plus à attendre de réponse.
  const abonnement = await db.abonnement.findFirst({ where: { id, restaurantId: restaurant.id }, select: { clientId: true } });
  if (abonnement) await oublierDemandePause(restaurant.id, abonnement.clientId);
  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/subscribers", "layout");
  return { ok: true };
}

/** Arrête la pause en cours, ou annule celle qui n'aurait pas dû compter. */
export async function finirPause(pauseId: string, action: "reprendre" | "annuler"): Promise<EtatPause> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const resultat = await arreterPause({ restaurantId: restaurant.id, auteurId: utilisateur.id }, identifiant.parse(pauseId), z.enum(["reprendre", "annuler"]).parse(action));
  revalidatePath("/subscribers", "layout");
  if (resultat !== "ok") return { ok: false, message: (await getTranslations("pause.erreurs"))("introuvable") };
  signalerChangement(restaurant.clerkOrgId);
  return { ok: true };
}

/** Accepte ou refuse la pause demandée par un client, pour tous ses abonnements. Les dates sont celles de sa demande, jamais celles de la page. */
export async function repondreDemandePause(clientId: string, reponse: "accepter" | "refuser"): Promise<EtatPause> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("pause.erreurs");
  const id = identifiant.parse(clientId);
  const accepte = z.enum(["accepter", "refuser"]).parse(reponse) === "accepter";
  // Rangée par restaurant : la demande faite à un autre restaurant n'est jamais trouvée ici.
  const demande = await trouverDemandePause(restaurant.id, id);
  if (!demande) return { ok: false, message: t("demandeRetiree") };

  let fin = "";
  if (accepte) {
    const { dateDebut, dateFin, motif } = demande;
    const resultat = await mettreClientEnPause({ restaurantId: restaurant.id, auteurId: utilisateur.id }, id, { dateDebut, dateFin, motif });
    if (!resultat.ok) return { ok: false, message: t(resultat.raison) };
    fin = formaterDate(resultat.dateFin);
    await oublierDemandePause(restaurant.id, id);
  } else await refuserDemandePause(restaurant.id, id, demande);

  const tMessage = await getTranslations(`notifications.pause${accepte ? "Acceptee" : "Refusee"}`);
  const message = { titre: tMessage("titre", { restaurant: restaurant.nom }), corps: tMessage("corps", { fin }), page: accepte ? `/home?restaurant=${encodeURIComponent(restaurant.slug)}` : "/profile", sujet: `pause:${id}` };
  after(() => envoyer([{ utilisateurId: id, message }]).catch(() => console.error("Réponse à une demande de pause non envoyée")));
  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/subscribers", "layout");
  revalidatePath("/dashboard");
  return { ok: true };
}

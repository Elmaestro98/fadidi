"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { corrigerCompteur } from "@/lib/abonnements/correction";
import { schemaCorrection } from "@/lib/abonnements/correction-validation";
import { bloquerTelephones, changerNumeros } from "@/lib/abonnements/compte-client";
import { changerPhotoClient } from "@/lib/abonnements/photo-client";
import { schemaNumeros } from "@/lib/abonnements/numeros-validation";
import { effacerPhoto, rangerPhoto } from "@/lib/photos/stockage";
import { signalerChangement } from "@/lib/stats/direct";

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

  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/subscribers", "layout");
  return { succes: t("succes", { n: restants }) };
}

export type EtatConnexion = { ok: boolean; message: string; erreurs?: { telephone?: string; telephone2?: string } } | null;

/** Change les numéros d'un client du restaurant, avec trace au journal (F-14). */
export async function enregistrerNumeros(clientId: string, _etat: EtatConnexion, donnees: FormData): Promise<EtatConnexion> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("connexionClient");

  const lecture = schemaNumeros.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: NonNullable<EtatConnexion>["erreurs"] = {};
    for (const issue of lecture.error.issues) {
      const champ = issue.path[0];
      if (champ === "telephone" || champ === "telephone2") erreurs[champ] ??= t(issue.message === "identiques" ? "erreurs.identiques" : "erreurs.numero");
    }
    return { ok: false, message: t("erreurs.general"), erreurs };
  }

  const resultat = await changerNumeros({ restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: identifiant.parse(clientId) }, lecture.data);
  if (resultat !== "ok") return { ok: false, message: t(`erreurs.${resultat}`) };
  revalidatePath("/subscribers", "layout");
  return { ok: true, message: t("enregistre") };
}

/** Téléphone perdu ou volé : QR bloqués et sessions fermées (F-55). */
export async function signalerPerte(clientId: string): Promise<EtatConnexion> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("connexionClient");
  const resultat = await bloquerTelephones({ restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: identifiant.parse(clientId) });
  revalidatePath("/subscribers", "layout");
  return resultat === "ok" ? { ok: true, message: t("bloque") } : { ok: false, message: t(`erreurs.${resultat}`) };
}

/** Photo du client, prise avec son accord et montrée au serveur à chaque scan. */
export async function envoyerPhotoClient(clientId: string, donnees: FormData): Promise<EtatConnexion> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("photoClient");
  const demande = { restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: identifiant.parse(clientId) };
  const fichier = donnees.get("photo");
  let nouvelle: string | null;
  try {
    nouvelle = fichier instanceof File ? await rangerPhoto("clients", fichier) : null;
  } catch (erreur) {
    console.error("Photo non rangée", erreur instanceof Error ? erreur.message : "inconnue");
    return { ok: false, message: t("echec") };
  }
  if (!nouvelle) return { ok: false, message: t("illisible") };

  const resultat = await changerPhotoClient(demande, nouvelle);
  // La photo qui ne sert plus : la nouvelle si le client n'est pas d'ici, sinon l'ancienne.
  const inutile = resultat === "introuvable" ? nouvelle : resultat.ancienne;
  if (inutile) await effacerPhoto("clients", inutile);
  if (resultat === "introuvable") return { ok: false, message: t("echec") };
  revalidatePath("/", "layout");
  return { ok: true, message: t("enregistree") };
}

export async function retirerPhotoClient(clientId: string): Promise<EtatConnexion> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("photoClient");
  const resultat = await changerPhotoClient({ restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: identifiant.parse(clientId) }, null);
  if (resultat === "introuvable") return { ok: false, message: t("echec") };
  if (resultat.ancienne) await effacerPhoto("clients", resultat.ancienne);
  revalidatePath("/", "layout");
  return { ok: true, message: t("retiree") };
}

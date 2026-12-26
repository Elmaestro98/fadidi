"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CanalConnexion, Role } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { creerCompteClient } from "@/lib/auth/clients";
import { exigerEquipe } from "@/lib/auth/espaces";
import { creerJetonConnexion, peutRecevoirQrClient } from "@/lib/auth/jetons";
import { memeNom, schemaVente } from "@/lib/abonnements/validation";
import { enregistrerVente, lireRenouvellement, type Renouvellement } from "@/lib/abonnements/vente";
import { dessinerQr, type ImageQr } from "@/lib/qr/image";

export type EtatVente = {
  /** Message par champ, déjà traduit. */
  erreurs?: Partial<Record<string, string>>;
  message?: string;
  /** Le numéro existe sous un autre nom : le gérant doit confirmer ce numéro précis. */
  confirmation?: { telephone: string; message: string };
  /** Le client a un abonnement en cours : le gérant doit voir quand le nouveau commence. */
  renouvellement?: Renouvellement;
} | null;

/** Vend une formule à un client : compte, abonnement et paiement (F-42, F-54), puis page du QR. */
export async function vendre(cle: string, _etat: EtatVente, donnees: FormData): Promise<EtatVente> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const cleValide = z.uuid().parse(cle);
  const t = await getTranslations("vente");

  const lecture = schemaVente.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of lecture.error.issues) {
      const champ = issue.path[0];
      if (champ === "nom" || champ === "telephone" || champ === "formuleId" || champ === "moyen" || champ === "reference") {
        erreurs[champ] ??= t(`erreurs.${champ}`);
      }
    }
    return { erreurs, message: t("erreurs.general") };
  }
  const vente = lecture.data;

  // Vérifiée avant de créer un compte : une formule retirée ne doit pas laisser de client sans abonnement.
  const enVente = await db.formule.count({ where: { id: vente.formuleId, restaurantId: restaurant.id, archiveeLe: null } });
  if (enVente === 0) return { message: t("erreurs.formuleRetiree") };

  // Numéro déjà connu sous un autre nom : sans doute une faute de frappe, le gérant doit confirmer.
  const existant = await db.utilisateur.findFirst({
    where: { OR: [{ telephone: vente.telephone }, { telephone2: vente.telephone }] },
    select: { id: true, nom: true, membres: { where: { restaurantId: restaurant.id, role: Role.CLIENT }, select: { id: true } } },
  });
  if (existant) {
    const autreNom = !memeNom(existant.nom, vente.nom);
    const numeroAVerifier = autreNom && vente.numeroConfirme !== vente.telephone;
    // Abonnement en cours : le gérant doit avoir vu la date de début du nouveau, une fois par client.
    const renouvellement = await lireRenouvellement(restaurant.id, existant.id, vente.telephone);
    const debutAVerifier = renouvellement !== null && vente.debutPour !== vente.telephone;

    if (numeroAVerifier || debutAVerifier) {
      // Les deux vérifications s'affichent toujours ensemble : l'une ne doit jamais effacer l'autre.
      // Le nom n'est montré que s'il s'agit déjà d'un client de CE restaurant (isolation, règle absolue 1).
      const texte = existant.membres.length > 0 ? t("confirmation.connu", { nom: existant.nom }) : t("confirmation.autre");
      return {
        message: t(numeroAVerifier ? "erreurs.confirmer" : "erreurs.debutAVerifier"),
        confirmation: autreNom ? { telephone: vente.telephone, message: texte } : undefined,
        renouvellement: renouvellement ?? undefined,
      };
    }
  }

  let clientId: string;
  try {
    const client = await creerCompteClient({ nom: vente.nom, telephone: vente.telephone, restaurantId: restaurant.id, creeParId: utilisateur.id });
    clientId = client.id;
  } catch (erreur) {
    console.error("Création du compte client impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { message: t("erreurs.compte") };
  }

  const abonnementId = await enregistrerVente({
    cle: cleValide,
    restaurantId: restaurant.id,
    vendeurId: utilisateur.id,
    clientId,
    formuleId: vente.formuleId,
    moyen: vente.moyen,
    debut: vente.debut,
    reference: vente.moyen === "ESPECES" ? null : vente.reference,
  });
  if (!abonnementId) return { message: t("erreurs.formuleRetiree") };

  revalidatePath("/plans");
  redirect(`/subscriptions/${abonnementId}/connect`);
}

export type ResultatQr = { ok: true; jetonId: string; image: ImageQr; dureeSecondes: number } | { ok: false; raison: "equipe" | "erreur" };

const identifiant = z.string().min(1).max(64);

/** Crée un QR de connexion pour le client d'un abonnement du restaurant (F-54). Annule le précédent. */
export async function creerQrConnexion(abonnementId: string): Promise<ResultatQr> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const abonnement = await db.abonnement.findFirst({
    where: { id: identifiant.parse(abonnementId), restaurantId: restaurant.id },
    select: { clientId: true },
  });
  if (!abonnement) return { ok: false, raison: "erreur" };
  if (!(await peutRecevoirQrClient(abonnement.clientId))) return { ok: false, raison: "equipe" };

  try {
    const jeton = await creerJetonConnexion({
      utilisateurId: abonnement.clientId,
      restaurantId: restaurant.id,
      canal: CanalConnexion.QR_COMPTOIR,
      creeParId: utilisateur.id,
    });
    return { ok: true, jetonId: jeton.id, image: dessinerQr(jeton.url), dureeSecondes: jeton.dureeSecondes };
  } catch (erreur) {
    // Jamais le jeton ni le lien dans les journaux.
    console.error("QR de connexion impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { ok: false, raison: "erreur" };
  }
}

/** Le client a-t-il scanné ce code ? Interrogé par l'écran du gérant toutes les 3 secondes. */
export async function verifierConnexion(jetonId: string): Promise<boolean> {
  const { restaurant } = await exigerEquipe("gerant");
  const jeton = await db.jetonConnexion.findFirst({
    where: { id: identifiant.parse(jetonId), restaurantId: restaurant.id },
    select: { utiliseLe: true },
  });
  return Boolean(jeton?.utiliseLe);
}

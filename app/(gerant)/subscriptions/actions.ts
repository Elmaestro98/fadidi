"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { creerCompteClient } from "@/lib/auth/clients";
import { exigerEquipe } from "@/lib/auth/espaces";
import { peutRecevoirQrClient } from "@/lib/auth/jetons";
import { offrePermetVente } from "@/lib/abonnements/limite";
import { memeNom, schemaVente } from "@/lib/abonnements/validation";
import { enregistrerVente, lireRenouvellement, type Renouvellement } from "@/lib/abonnements/vente";
import { remettreQr, type ResultatQr } from "@/lib/qr/connexion";
import { signalerChangement } from "@/lib/stats/direct";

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
      if (champ === "nom" || champ === "telephone" || champ === "formuleId" || champ === "moyen" || champ === "reference" || champ === "montantRecu") {
        erreurs[champ] ??= t(`erreurs.${champ}`);
      }
    }
    return { erreurs, message: t("erreurs.general") };
  }
  const vente = lecture.data;

  // Vérifiée avant de créer un compte : une formule retirée ne doit pas laisser de client sans abonnement.
  const enVente = await db.formule.findFirst({ where: { id: vente.formuleId, restaurantId: restaurant.id, archiveeLe: null }, select: { prixFcfa: true } });
  if (enVente && (vente.montantRecu ?? 0) > enVente.prixFcfa) return { message: t("erreurs.general"), erreurs: { montantRecu: t("erreurs.montantRecu") } };
  if (!enVente) return { message: t("erreurs.formuleRetiree") };

  // Numéro déjà connu sous un autre nom : sans doute une faute de frappe, le gérant doit confirmer.
  const existant = await db.utilisateur.findFirst({
    where: { OR: [{ telephone: vente.telephone }, { telephone2: vente.telephone }] },
    select: { id: true, nom: true, membres: { where: { restaurantId: restaurant.id, role: Role.CLIENT }, select: { id: true } } },
  });
  // Avant de créer un compte : l'offre du restaurant limite le nombre d'abonnés (F-61).
  if (!(await offrePermetVente(restaurant.id, existant?.id ?? null))) return { message: t("erreurs.offre") };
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

  const resultat = await enregistrerVente({
    cle: cleValide,
    restaurantId: restaurant.id,
    vendeurId: utilisateur.id,
    clientId,
    formuleId: vente.formuleId,
    moyen: vente.moyen,
    recu: vente.montantRecu,
    debut: vente.debut,
    reference: vente.moyen === "ESPECES" ? null : vente.reference,
  });
  if (!resultat.ok) return { message: t(`erreurs.${resultat.raison}`) };

  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/plans");
  redirect(`/subscriptions/${resultat.id}/connect`);
}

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

  return remettreQr(abonnement.clientId, restaurant.id, utilisateur.id);
}

/** La personne a-t-elle scanné ce code ? Interrogé par l'écran du gérant toutes les 3 secondes. */
export async function verifierConnexion(jetonId: string): Promise<boolean> {
  const { restaurant } = await exigerEquipe("gerant");
  const jeton = await db.jetonConnexion.findFirst({
    where: { id: identifiant.parse(jetonId), restaurantId: restaurant.id },
    select: { utiliseLe: true },
  });
  return Boolean(jeton?.utiliseLe);
}

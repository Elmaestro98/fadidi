"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { offrePermetVente } from "@/lib/abonnements/limite";
import { enCours } from "@/lib/abonnements/liste";
import { reprendreAbonnement } from "@/lib/abonnements/reprise";
import { schemaReprise, verifierReprise, type ChampReprise } from "@/lib/abonnements/reprise-validation";
import { memeNom } from "@/lib/abonnements/validation";
import { creerCompteClient } from "@/lib/auth/clients";
import { exigerEquipe } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { formaterDate } from "@/lib/format";
import { signalerChangement } from "@/lib/stats/direct";

export type EtatReprise =
  | { ok: true; message: string; /** Clé du formulaire suivant. */ cle: string }
  | { ok: false; message: string; erreurs?: Partial<Record<ChampReprise, string>>; confirmation?: { telephone: string; message: string } };

/** Enregistre un abonné du cahier, avec son abonnement en cours. */
export async function reprendre(cle: string, donnees: FormData): Promise<EtatReprise> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const cleValide = z.uuid().parse(cle);
  const t = await getTranslations("reprise");
  const refuser = (champs: ChampReprise[]): EtatReprise => ({ ok: false, message: t("erreurs.general"), erreurs: Object.fromEntries(champs.map((c) => [c, t(`erreurs.${c}`)])) });

  const lecture = schemaReprise.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return refuser(lecture.error.issues.map((i) => i.path[0] as ChampReprise));
  const { nom, telephone, numeroConfirme, ...saisie } = lecture.data;

  const formule = await db.formule.findFirst({ where: { id: saisie.formuleId, restaurantId: restaurant.id, archiveeLe: null }, select: { nombreRepas: true } });
  if (!formule) return { ok: false, message: t("erreurs.formuleRetiree") };
  const champs = verifierReprise(saisie, formule.nombreRepas === null, aujourdhui());
  if (champs.length > 0) return refuser(champs);

  // Tout est vérifié avant de créer un compte, pour ne pas laisser de client sans abonnement.
  const existant = await db.utilisateur.findFirst({
    where: { OR: [{ telephone }, { telephone2: telephone }] },
    select: { id: true, nom: true, membres: { where: { restaurantId: restaurant.id, role: Role.CLIENT }, select: { id: true } }, abonnements: { where: { ...enCours(restaurant.id), id: { not: cleValide } }, select: { id: true }, take: 1 } },
  });
  if (existant && existant.abonnements.length > 0) return { ok: false, message: t("erreurs.dejaEnCours") };
  if (!(await offrePermetVente(restaurant.id, existant?.id ?? null))) return { ok: false, message: t("erreurs.offre") };
  if (existant && !memeNom(existant.nom, nom) && numeroConfirme !== telephone) {
    // Le nom n'est montré que s'il s'agit déjà d'un client de CE restaurant (règle absolue 1).
    const message = existant.membres.length > 0 ? t("confirmation.connu", { nom: existant.nom }) : t("confirmation.autre");
    return { ok: false, message: t("erreurs.confirmer"), confirmation: { telephone, message } };
  }

  let client: { id: string; nom: string };
  try {
    client = await creerCompteClient({ nom, telephone, restaurantId: restaurant.id, creeParId: utilisateur.id });
  } catch (erreur) {
    console.error("Création du compte client impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return { ok: false, message: t("erreurs.compte") };
  }

  const resultat = await reprendreAbonnement({ ...saisie, cle: cleValide, restaurantId: restaurant.id, auteurId: utilisateur.id, clientId: client.id });
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.raison}`) };
  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/subscribers", "layout");
  return { ok: true, message: t("enregistre", { nom: client.nom, fin: formaterDate(resultat.dateFin) }), cle: randomUUID() };
}

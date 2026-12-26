"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { aujourdhui } from "@/lib/dates";
import { fetesAVenir } from "@/lib/fermetures/fetes";
import { declarerFermeture, modifierFermeture, refuserFete, rouvrir, simulerFermeture } from "@/lib/fermetures/service";
import { ecrireJour, schemaFermeture } from "@/lib/fermetures/validation";
import { signalerChangement } from "@/lib/stats/direct";

export type EtatFermeture = { erreurs?: Partial<Record<string, string>>; message?: string } | null;

const identifiant = z.string().min(1).max(64);
const CHAMPS = ["dateDebut", "dateFin", "portee", "motif", "precision"];

/** La fermeture modifiée, relue dans le restaurant de la session (règle absolue 1). */
async function debutActuel(restaurantId: string, id: string | null) {
  if (id === null) return undefined;
  const f = await db.fermeture.findFirst({ where: { id: identifiant.parse(id), restaurantId }, select: { dateDebut: true } });
  return f?.dateDebut;
}

/** Déclare une fermeture (id vide) ou la modifie (F-51). `feteId` : fête proposée que le gérant confirme. */
export async function enregistrerFermeture(id: string | null, feteId: string | null, _etat: EtatFermeture, donnees: FormData): Promise<EtatFermeture> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("fermetures.erreurs");
  const auteur = { restaurantId: restaurant.id, auteurId: utilisateur.id };

  const lecture = schemaFermeture(aujourdhui(), await debutActuel(restaurant.id, id)).safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of lecture.error.issues) {
      const champ = String(issue.path[0] ?? "");
      if (CHAMPS.includes(champ)) erreurs[champ] ??= t(issue.message as Parameters<typeof t>[0]);
    }
    return { erreurs, message: t("general") };
  }

  // Le nom de la fête vient de notre liste, jamais du navigateur : il sert à ne plus la proposer ensuite.
  const fete = feteId === null ? undefined : fetesAVenir(aujourdhui()).find((f) => f.id === feteId);
  const saisie = fete ? { ...lecture.data, precision: fete.nom } : lecture.data;
  const resultat = id === null ? await declarerFermeture(auteur, saisie, fete ? "FETE_PROPOSEE" : "SAISIE") : await modifierFermeture(auteur, id, saisie);
  if (!resultat.ok) return { message: t(resultat.raison) };

  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/", "layout");
  redirect(`/closures?day=${ecrireJour(saisie.dateDebut)}`);
}

/** Combien d'abonnements seraient prolongés ? Null si la saisie est incomplète. */
export async function apercuFermeture(id: string | null, donnees: FormData): Promise<number | null> {
  const { restaurant } = await exigerEquipe("gerant");
  const lecture = schemaFermeture(aujourdhui(), await debutActuel(restaurant.id, id)).safeParse(Object.fromEntries(donnees));
  return lecture.success ? simulerFermeture(restaurant.id, id, lecture.data) : null;
}

/** Rouvre le restaurant en un geste (cahier 5.6). */
export async function rouvrirRestaurant(id: string): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  await rouvrir({ restaurantId: restaurant.id, auteurId: utilisateur.id }, identifiant.parse(id));
  signalerChangement(restaurant.clerkOrgId);
  revalidatePath("/", "layout");
}

/** Le restaurant reste ouvert pour cette fête : ne plus la proposer. */
export async function resterOuvert(feteId: string): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const fete = fetesAVenir(aujourdhui()).find((f) => f.id === feteId);
  if (fete) await refuserFete({ restaurantId: restaurant.id, auteurId: utilisateur.id }, fete);
  revalidatePath("/closures");
}

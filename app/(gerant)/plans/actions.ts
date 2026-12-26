"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { journaliser } from "@/lib/audit";
import { exigerEquipe } from "@/lib/auth/espaces";
import { lireFormulaireFormule, type FormuleValidee } from "@/lib/formules/validation";

export type EtatFormulaire = {
  /** Message par champ, déjà traduit. */
  erreurs?: Partial<Record<string, string>>;
  /** Message général, déjà traduit. */
  message?: string;
  /** Valeurs saisies, réaffichées après une erreur (React vide le formulaire après l'envoi). */
  saisie?: { nom: string; type: string; prixFcfa: string; nombreRepas: string; dureeJours: string; maxParJour: string; creneaux: string[] };
} | null;

const identifiant = z.string().min(1).max(64);

/** Copie des champs d'une formule pour le journal d'audit. */
function resume(f: FormuleValidee) {
  return { nom: f.nom, type: f.type, prixFcfa: f.prixFcfa, nombreRepas: f.nombreRepas, dureeJours: f.dureeJours, maxParJour: f.maxParJour, creneaux: f.creneaux };
}

/**
 * Crée une formule (id vide) ou la modifie (F-41). Règle absolue 6 : une formule déjà vendue
 * n'est jamais modifiée ; elle est archivée et une nouvelle version la remplace.
 */
export async function enregistrerFormule(id: string | null, _etat: EtatFormulaire, donnees: FormData): Promise<EtatFormulaire> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("formules.erreurs");

  const texte = (cle: string) => String(donnees.get(cle) ?? "");
  const saisie = { nom: texte("nom"), type: texte("type"), prixFcfa: texte("prixFcfa"), nombreRepas: texte("nombreRepas"), dureeJours: texte("dureeJours"), maxParJour: texte("maxParJour"), creneaux: donnees.getAll("creneaux").map(String) };

  const lecture = lireFormulaireFormule(donnees);
  if (!lecture.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of lecture.error.issues) {
      const champ = String(issue.path[0] ?? "");
      if (champ && !erreurs[champ]) erreurs[champ] = t(issue.message as Parameters<typeof t>[0]);
    }
    return { erreurs, message: t("general"), saisie };
  }
  const formule = lecture.data;

  if (id === null) {
    await db.$transaction(async (tx) => {
      const creee = await tx.formule.create({ data: { ...formule, restaurantId: restaurant.id, familleId: randomUUID() } });
      await journaliser({ restaurantId: restaurant.id, auteurId: utilisateur.id, action: "formule.creee", cible: `Formule:${creee.id}`, apres: resume(formule) }, tx);
    });
  } else {
    const idValide = identifiant.parse(id);
    const ok = await db.$transaction(async (tx) => {
      // Toujours filtrer par le restaurant de la session (règle absolue 1).
      const actuelle = await tx.formule.findFirst({
        where: { id: idValide, restaurantId: restaurant.id, archiveeLe: null },
        include: { _count: { select: { abonnements: true } } },
      });
      if (!actuelle) return false;
      const avant = resume({ ...actuelle, type: actuelle.type, creneaux: actuelle.creneaux });

      if (actuelle._count.abonnements === 0) {
        // Jamais vendue : on peut la corriger sur place.
        await tx.formule.update({ where: { id: actuelle.id }, data: formule });
        await journaliser({ restaurantId: restaurant.id, auteurId: utilisateur.id, action: "formule.modifiee", cible: `Formule:${actuelle.id}`, avant, apres: resume(formule) }, tx);
        return true;
      }

      // Déjà vendue : archivage puis nouvelle version. La condition archiveeLe: null évite deux versions concurrentes.
      const archivee = await tx.formule.updateMany({ where: { id: actuelle.id, archiveeLe: null }, data: { archiveeLe: new Date() } });
      if (archivee.count === 0) return false;
      const nouvelle = await tx.formule.create({
        data: { ...formule, restaurantId: restaurant.id, familleId: actuelle.familleId, version: actuelle.version + 1 },
      });
      await journaliser(
        { restaurantId: restaurant.id, auteurId: utilisateur.id, action: "formule.nouvelle_version", cible: `Formule:${nouvelle.id}`, avant: { ...avant, id: actuelle.id, version: actuelle.version }, apres: { ...resume(formule), version: nouvelle.version } },
        tx,
      );
      return true;
    });
    if (!ok) return { message: t("introuvable"), saisie };
  }

  revalidatePath("/plans");
  redirect("/plans");
}

/** Retire une formule de la vente (archivage). Les abonnements en cours gardent leurs conditions. */
export async function archiverFormule(id: string): Promise<void> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const idValide = identifiant.parse(id);
  await db.$transaction(async (tx) => {
    const resultat = await tx.formule.updateMany({ where: { id: idValide, restaurantId: restaurant.id, archiveeLe: null }, data: { archiveeLe: new Date() } });
    if (resultat.count === 1) {
      await journaliser({ restaurantId: restaurant.id, auteurId: utilisateur.id, action: "formule.archivee", cible: `Formule:${idValide}` }, tx);
    }
  });
  revalidatePath("/plans");
}

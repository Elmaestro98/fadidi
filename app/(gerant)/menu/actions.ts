"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { schemaLimites } from "@/lib/menu/choix";
import { enregistrerLimites } from "@/lib/menu/choix-service";
import { copierMenu, enregistrerMenu, enregistrerPlat, lirePhotoDuPlat, marquerEpuise, retirerPlat, trouverPlat } from "@/lib/menu/service";
import { enregistrerVisuel, schemaVisuel } from "@/lib/menu/visuels";
import { estServi, JOURS_AVANCE, lireJourMenu, schemaMenu, schemaPlat } from "@/lib/menu/validation";
import { clePublique } from "@/lib/notifications/envoi";
import { annoncerMenu, preparerAnnonce } from "@/lib/notifications/menu";
import { effacerPhoto, rangerPhoto } from "@/lib/photos/stockage";
import { CRENEAUX, lireHoraires } from "@/lib/restaurant/profil";

const identifiant = z.string().min(1).max(64);

export type EtatPlat = { ok: boolean; message: string; platId?: string | null; erreurs?: { nom?: string; description?: string } } | null;

/** Ajoute un plat (id null) ou le corrige (F-49). */
export async function sauverPlat(id: string | null, _etat: EtatPlat, donnees: FormData): Promise<EtatPlat> {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("menu");
  const lecture = schemaPlat.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) {
    const erreurs: NonNullable<EtatPlat>["erreurs"] = {};
    for (const issue of lecture.error.issues) {
      const champ = issue.path[0];
      if (champ === "nom" || champ === "description") erreurs[champ] ??= t(`erreurs.${champ}`);
    }
    return { ok: false, message: t("erreurs.general"), erreurs };
  }
  const platId = id === null ? null : identifiant.parse(id);

  const fichier = donnees.get("photo");
  let nouvelle: string | null = null;
  if (fichier instanceof File) {
    try {
      nouvelle = await rangerPhoto("plats", fichier);
    } catch (erreur) {
      console.error("Photo non rangée", erreur instanceof Error ? erreur.message : "inconnue");
      return { ok: false, message: t("erreurs.photo") };
    }
    if (nouvelle === null) return { ok: false, message: t("erreurs.photoRefusee") };
  }
  const changee = nouvelle !== null || donnees.get("sansPhoto") === "oui";
  const ancienne = changee && platId !== null ? await lirePhotoDuPlat(restaurant.id, platId) : null;

  const resultat = await enregistrerPlat(restaurant.id, platId, { ...lecture.data, ...(changee ? { photoCle: nouvelle } : {}) });
  // La photo qui ne sert plus : la nouvelle si le plat est refusé, l'ancienne s'il est enregistré.
  const inutile = resultat === "ok" ? ancienne : nouvelle;
  if (inutile) await effacerPhoto("plats", inutile);
  if (resultat === "existe") return { ok: false, message: t("erreurs.general"), erreurs: { nom: t("erreurs.existe") } };
  if (resultat === "introuvable") return { ok: false, message: t("erreurs.platRetire") };
  revalidatePath("/menu");
  return { ok: true, message: t(id === null ? "plats.ajoute" : "plats.corrige", { nom: lecture.data.nom }), platId: platId ?? (await trouverPlat(restaurant.id, lecture.data.nom)) };
}

/** Garde une image du menu que le gérant vient de partager ou de télécharger (cahier 4.6). Faux si elle n'est pas gardée. */
export async function garderVisuel(donnees: FormData): Promise<boolean> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const { image, jour: texteJour, ...reste } = Object.fromEntries(donnees);
  const lecture = schemaVisuel.safeParse(reste);
  const jour = typeof texteJour === "string" ? lireJourMenu(texteJour, aujourdhui()) : null;
  if (!lecture.success || !jour || !(image instanceof File)) return false;
  let imageCle: string | null = null;
  try {
    imageCle = await rangerPhoto("plats", image);
    if (!imageCle) return false;
    const inutiles = await enregistrerVisuel(restaurant.id, utilisateur.id, { ...lecture.data, jour, imageCle });
    await Promise.all(inutiles.map((cle) => effacerPhoto("plats", cle)));
    revalidatePath("/menu");
    return true;
  } catch (erreur) {
    console.error("Image du menu non gardée", erreur instanceof Error ? erreur.name : "inconnue");
    if (imageCle) await effacerPhoto("plats", imageCle);
    return false;
  }
}

/** Retire un plat de la liste et des menus à venir. */
export async function oterPlat(id: string): Promise<void> {
  const { restaurant } = await exigerEquipe("gerant");
  await retirerPlat(restaurant.id, identifiant.parse(id));
  revalidatePath("/menu");
}

export type EtatMenu = { ok: boolean; message: string } | null;

/** Enregistre les plats d'un service, pour un jour entre aujourd'hui et dans 7 jours. */
export async function sauverMenu(jourTexte: string, creneau: string, platIds: string[]): Promise<EtatMenu> {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("menu");
  const jour = lireJourMenu(jourTexte, aujourdhui());
  // Page restée ouverte après minuit : le jour affiché n'est plus modifiable.
  if (!jour) return { ok: false, message: t("erreurs.jour") };
  const lecture = schemaMenu.safeParse({ creneau, platIds });
  if (!lecture.success) return { ok: false, message: t("erreurs.tropDePlats") };
  if (!estServi(lireHoraires(restaurant.horaires), lecture.data.creneau, jour)) return { ok: false, message: t("erreurs.ferme") };

  const resultat = await enregistrerMenu({ restaurantId: restaurant.id, jour, ...lecture.data });
  revalidatePath("/menu");
  if (resultat !== "ok") return { ok: false, message: t(`erreurs.${resultat}`) };
  return { ok: true, message: t(lecture.data.platIds.length > 0 ? "service.enregistre" : "service.vide") };
}

const schemaService = z.object({ jour: z.string().max(10), creneau: z.enum(CRENEAUX) });
const schemaCopie = z.object({ source: schemaService, cibles: z.array(schemaService).min(1).max((JOURS_AVANCE + 1) * CRENEAUX.length) });

/** Copie le menu d'un service vers d'autres services encore vides, d'aujourd'hui à dans 7 jours. */
export async function copierVers(source: z.infer<typeof schemaService>, cibles: z.infer<typeof schemaService>[]): Promise<EtatMenu> {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("menu");
  const lecture = schemaCopie.parse({ source, cibles });
  const auj = aujourdhui();
  const horaires = lireHoraires(restaurant.horaires);
  const jourSource = lireJourMenu(lecture.source.jour, auj);
  if (!jourSource) return { ok: false, message: t("erreurs.jour") };
  // Un jour passé, ou un service non assuré, est laissé de côté.
  const valides = lecture.cibles.flatMap(({ jour: texte, creneau }) => {
    const jour = lireJourMenu(texte, auj);
    return jour && estServi(horaires, creneau, jour) ? [{ jour, creneau }] : [];
  });
  const n = await copierMenu(restaurant.id, { jour: jourSource, creneau: lecture.source.creneau }, valides);
  revalidatePath("/menu");
  return n > 0 ? { ok: true, message: t("copie.fait", { n }) } : { ok: false, message: t("copie.rien") };
}

/** Heures limites pour choisir un plat, le jour même. */
export async function sauverLimites(_etat: EtatMenu, donnees: FormData): Promise<EtatMenu> {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("menu");
  const lecture = schemaLimites.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return { ok: false, message: t("erreurs.limites") };
  await enregistrerLimites(restaurant.id, lecture.data);
  revalidatePath("/menu");
  return { ok: true, message: t("limites.enregistre") };
}

/** « Épuisé » ou de nouveau disponible, pour le menu d'aujourd'hui. */
export async function changerEpuise(id: string, epuise: boolean): Promise<void> {
  const { restaurant } = await exigerEquipe("gerant");
  await marquerEpuise(restaurant.id, identifiant.parse(id), z.boolean().parse(epuise));
  revalidatePath("/menu");
}

/** Aperçu de l'annonce d'un menu, sans rien envoyer. */
export async function lireAnnonce(jourTexte: string, creneau: string): Promise<{ ok: true; titre: string; corps: string; nombre: number } | { ok: false; message: string }> {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("menu.annonce");
  const service = schemaService.parse({ jour: jourTexte, creneau });
  const jour = lireJourMenu(service.jour, aujourdhui());
  if (!jour || !clePublique()) return { ok: false, message: t(jour ? "refus.inactif" : "refus.jour") };
  const annonce = await preparerAnnonce(restaurant, { jour, creneau: service.creneau }, new Date());
  return annonce.ok ? { ok: true, titre: annonce.titre, corps: annonce.corps, nombre: annonce.clients.length } : { ok: false, message: t(`refus.${annonce.raison}`) };
}

/** Prévient les abonnés du menu d'un service, une seule fois. */
export async function prevenirAbonnes(jourTexte: string, creneau: string): Promise<EtatMenu> {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("menu.annonce");
  const service = schemaService.parse({ jour: jourTexte, creneau });
  const jour = lireJourMenu(service.jour, aujourdhui());
  if (!jour || !clePublique()) return { ok: false, message: t(jour ? "refus.inactif" : "refus.jour") };
  const resultat = await annoncerMenu(restaurant, { jour, creneau: service.creneau }, new Date());
  revalidatePath("/menu");
  return resultat.ok ? { ok: true, message: t("envoyee", { n: resultat.acceptes }) } : { ok: false, message: t(`refus.${resultat.raison}`) };
}

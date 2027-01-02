import "server-only";
import { getTranslations } from "next-intl/server";
import { Role, type Prisma, type Restaurant } from "@prisma/client";
import { lireDettes } from "@/lib/abonnements/encaissement";
import { pausesDu } from "@/lib/abonnements/pause-regles";
import { abonnementCourant, statutReel } from "@/lib/abonnements/statut";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { formaterDate, formaterMoment } from "@/lib/format";
import { resumerPaiements } from "@/lib/stats/calculs";
import { formaterTelephone } from "@/lib/telephone";
import type { FormatExport, TypeExport } from "@/lib/exports/validation";
import type { Tableau } from "@/lib/exports/tableau";

/** Au-delà, un PDF ferait plus de cent pages et le fichier serait trop lourd à envoyer. */
export const LIGNES_MAX: Record<FormatExport, number> = { pdf: 2_000, excel: 20_000 };

type Demande = { restaurant: Pick<Restaurant, "id" | "nom">; auteur: string; type: TypeExport; format: FormatExport; debut: Date; fin: Date };
type Contenu = Pick<Tableau, "colonnes" | "lignes" | "resume">;

const telephone = (n: string | null) => (n ? formaterTelephone(n) : null);

/** Lit les lignes d'un export dans le restaurant de la session (F-48). */
export async function lireExport({ restaurant, auteur, type, format, debut, fin }: Demande): Promise<Tableau | "vide" | "trop"> {
  const t = await getTranslations("exports");
  const dates = { gte: debut, lt: ajouterJours(fin, 1) };
  // Une ligne de plus que la limite suffit pour savoir qu'il y en a trop.
  const take = LIGNES_MAX[format] + 1;
  const contenu =
    type === "repas" ? await lireRepas({ restaurantId: restaurant.id, dateHeure: dates }, take)
    : type === "encaissements" ? await lireEncaissements({ restaurantId: restaurant.id, payeLe: dates }, take)
    : await lireAbonnes(restaurant.id, take);

  if (contenu.lignes.length === 0) return "vide";
  if (contenu.lignes.length >= take) return "trop";
  return {
    ...contenu,
    titre: t(`types.${type}.titre`),
    restaurant: restaurant.nom,
    periode: type === "abonnes" ? t("auJour", { date: formaterDate(aujourdhui()) }) : t("duAu", { debut: formaterDate(debut), fin: formaterDate(fin) }),
    creation: t("creation", { moment: formaterMoment(new Date()), nom: auteur }),
  };
}

async function lireRepas(where: Prisma.RepasWhereInput, take: number): Promise<Contenu> {
  const t = await getTranslations("exports");
  const repas = await db.repas.findMany({
    where,
    orderBy: { dateHeure: "asc" },
    take,
    select: {
      dateHeure: true, creneau: true, mode: true,
      client: { select: { nom: true, telephone: true } }, serveur: { select: { nom: true } }, abonnement: { select: { nomFormule: true } },
      corrections: { select: { motif: true }, take: 1 },
    },
  });
  const annules = repas.filter((r) => r.corrections.length > 0).length;
  return {
    colonnes: [
      { titre: t("colonnes.date"), genre: "date", largeur: 12 },
      { titre: t("colonnes.heure"), genre: "heure", largeur: 8 },
      { titre: t("colonnes.service"), genre: "texte", largeur: 9 },
      { titre: t("colonnes.client"), genre: "texte", largeur: 26 },
      { titre: t("colonnes.telephone"), genre: "texte", largeur: 15 },
      { titre: t("colonnes.formule"), genre: "texte", largeur: 24 },
      { titre: t("colonnes.serviPar"), genre: "texte", largeur: 22 },
      { titre: t("colonnes.validation"), genre: "texte", largeur: 16 },
      { titre: t("colonnes.etat"), genre: "texte", largeur: 11 },
    ],
    lignes: repas.map((r) => [
      r.dateHeure, r.dateHeure, t(`creneaux.${r.creneau}`), r.client.nom, telephone(r.client.telephone), r.abonnement.nomFormule, r.serveur.nom,
      t(`modes.${r.mode}`), t(r.corrections.length > 0 ? "annule" : "valide"),
    ]),
    resume: [
      { nom: t("resume.servis"), valeur: repas.length - annules },
      { nom: t("resume.annules"), valeur: annules },
      { nom: t("resume.manuels"), valeur: repas.filter((r) => r.mode === "MANUEL" && r.corrections.length === 0).length },
    ],
  };
}

async function lireEncaissements(where: Prisma.PaiementWhereInput, take: number): Promise<Contenu> {
  const t = await getTranslations("exports");
  const tMoyens = await getTranslations("abonnes.fiche.moyens");
  const paiements = await db.paiement.findMany({
    where,
    orderBy: { payeLe: "asc" },
    take,
    select: {
      payeLe: true, montantFcfa: true, nature: true, moyen: true, reference: true, encaissePar: { select: { nom: true } },
      abonnement: { select: { nomFormule: true, client: { select: { nom: true, telephone: true } } } },
    },
  });
  const { total, rembourse, parMoyen } = resumerPaiements(paiements.map((p) => ({ moyen: p.moyen, nature: p.nature, montant: p.montantFcfa })));
  const moyens = (["ESPECES", "WAVE", "ORANGE_MONEY", "AUTRE"] as const).filter((m) => parMoyen.has(m));
  return {
    colonnes: [
      { titre: t("colonnes.date"), genre: "date", largeur: 12 },
      { titre: t("colonnes.heure"), genre: "heure", largeur: 8 },
      { titre: t("colonnes.client"), genre: "texte", largeur: 26 },
      { titre: t("colonnes.telephone"), genre: "texte", largeur: 15 },
      { titre: t("colonnes.formule"), genre: "texte", largeur: 24 },
      { titre: t("colonnes.nature"), genre: "texte", largeur: 16 },
      { titre: t("colonnes.moyen"), genre: "texte", largeur: 15 },
      { titre: t("colonnes.reference"), genre: "texte", largeur: 18 },
      { titre: t("colonnes.encaissePar"), genre: "texte", largeur: 20 },
      { titre: t("colonnes.montant"), genre: "montant", largeur: 16 },
    ],
    // Un remboursement est négatif : la somme de la colonne donne le total net.
    lignes: paiements.map((p) => [
      p.payeLe, p.payeLe, p.abonnement.client.nom, telephone(p.abonnement.client.telephone), p.abonnement.nomFormule, t(`natures.${p.nature}`),
      tMoyens(p.moyen), p.reference, p.encaissePar.nom, p.nature === "REMBOURSEMENT" ? -p.montantFcfa : p.montantFcfa,
    ]),
    resume: [
      { nom: t("resume.net"), valeur: total, montant: true },
      ...moyens.map((m) => ({ nom: tMoyens(m), valeur: parMoyen.get(m) ?? 0, montant: true })),
      { nom: t("resume.rembourses"), valeur: rembourse, montant: true },
    ],
  };
}

async function lireAbonnes(restaurantId: string, take: number): Promise<Contenu> {
  const t = await getTranslations("exports");
  const tStatuts = await getTranslations("abonnes.statuts");
  const clients = await db.utilisateur.findMany({
    where: { membres: { some: { restaurantId, role: Role.CLIENT, actif: true } } },
    orderBy: { nom: "asc" },
    take,
    select: {
      id: true, nom: true, telephone: true, telephone2: true,
      abonnements: { where: { restaurantId }, select: { nomFormule: true, nombreRepas: true, repasRestants: true, statut: true, dateDebut: true, dateFin: true, pauses: pausesDu(aujourdhui()) } },
    },
  });
  const dettes = await lireDettes(restaurantId);
  const lignes = clients.map((c) => {
    const a = abonnementCourant(c.abonnements);
    return { client: c, abonnement: a, statut: a && statutReel(a) };
  });
  const enCours = lignes.filter((l) => l.statut === "ACTIF" || l.statut === "EN_PAUSE" || l.statut === "A_VENIR").length;
  return {
    colonnes: [
      { titre: t("colonnes.client"), genre: "texte", largeur: 26 },
      { titre: t("colonnes.telephone"), genre: "texte", largeur: 15 },
      { titre: t("colonnes.telephone2"), genre: "texte", largeur: 15 },
      { titre: t("colonnes.formule"), genre: "texte", largeur: 24 },
      { titre: t("colonnes.statut"), genre: "texte", largeur: 12 },
      { titre: t("colonnes.restants"), genre: "nombre", largeur: 15 },
      { titre: t("colonnes.achetes"), genre: "nombre", largeur: 15 },
      { titre: t("colonnes.debut"), genre: "date", largeur: 12 },
      { titre: t("colonnes.fin"), genre: "date", largeur: 12 },
      { titre: t("colonnes.reste"), genre: "montant", largeur: 16 },
    ],
    lignes: lignes.map(({ client: c, abonnement: a, statut }) => [
      c.nom, telephone(c.telephone), telephone(c.telephone2), a?.nomFormule ?? null, statut ? tStatuts(statut) : t("sansAbonnement"),
      a && a.nombreRepas === null ? t("illimite") : (a?.repasRestants ?? null), a?.nombreRepas ?? null, a?.dateDebut ?? null, a?.dateFin ?? null, dettes.get(c.id) ?? 0,
    ]),
    resume: [
      { nom: t("resume.clients"), valeur: lignes.length },
      { nom: t("resume.enCours"), valeur: enCours },
      { nom: t("resume.sansEnCours"), valeur: lignes.length - enCours },
      { nom: t("resume.reste"), valeur: clients.reduce((n, c) => n + (dettes.get(c.id) ?? 0), 0) },
    ],
  };
}

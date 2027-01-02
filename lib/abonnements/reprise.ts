import "server-only";
import type { Prisma } from "@prisma/client";
import { offrePermetVente } from "@/lib/abonnements/limite";
import { enCours } from "@/lib/abonnements/liste";
import type { Reprise } from "@/lib/abonnements/reprise-validation";
import { dateFinSiVendue, lireFermeturesAVenir } from "@/lib/abonnements/vente";
import { journaliser } from "@/lib/audit";
import { ajouterJours, aujourdhui, ecartJours } from "@/lib/dates";
import { db } from "@/lib/db";
import { ecrireJour } from "@/lib/fermetures/validation";
import { verrouillerDates } from "@/lib/fermetures/verrou";

type Demande = Omit<Reprise, "nom" | "telephone" | "numeroConfirme"> & { cle: string; restaurantId: string; auteurId: string; clientId: string };
export type ResultatReprise = { ok: true; dateFin: Date } | { ok: false; raison: "formuleRetiree" | "offre" | "dejaEnCours" };

/**
 * Reprend un abonnement commencé avant Fadidi, avec ses conditions du cahier : prix, repas et dates peuvent
 * différer de la formule d'aujourd'hui. Il est marqué `repris` pour ne pas compter comme une vente du jour, et
 * son paiement est daté du premier jour. Les repas déjà pris ne sont pas recréés : seul le reste compte.
 */
export async function reprendreAbonnement({ cle, restaurantId, auteurId, clientId, ...saisie }: Demande): Promise<ResultatReprise> {
  return db.$transaction(async (tx): Promise<ResultatReprise> => {
    // Un double envoi, ou une fermeture déclarée au même instant, attend son tour.
    await verrouillerDates(tx, restaurantId);
    const deja = await tx.abonnement.findFirst({ where: { id: cle, restaurantId, clientId }, select: { dateFin: true } });
    if (deja) return { ok: true, dateFin: deja.dateFin };
    if ((await tx.abonnement.count({ where: { ...enCours(restaurantId), clientId } })) > 0) return { ok: false, raison: "dejaEnCours" };
    const formule = await tx.formule.findFirst({ where: { id: saisie.formuleId, restaurantId, archiveeLe: null } });
    if (!formule) return { ok: false, raison: "formuleRetiree" };
    if (!(await offrePermetVente(restaurantId, clientId, tx))) return { ok: false, raison: "offre" };

    // La date du cahier compte déjà les fermetures passées ; seules celles à venir la reculent.
    const auj = aujourdhui();
    const resteJours = ecartJours(auj, saisie.dateFin) + 1;
    const { dateFin, joursParFermeture } = dateFinSiVendue({ dureeJours: resteJours, creneaux: formule.creneaux }, await lireFermeturesAVenir(restaurantId, tx), auj);
    const illimitee = formule.nombreRepas === null;

    await tx.abonnement.create({
      data: {
        id: cle,
        restaurantId,
        clientId,
        formuleId: formule.id,
        nomFormule: formule.nom,
        type: formule.type,
        prixFcfa: saisie.prixFcfa,
        nombreRepas: illimitee ? null : saisie.nombreRepas,
        repasRestants: illimitee ? null : saisie.repasRestants,
        dureeJours: ecartJours(saisie.dateDebut, saisie.dateFin) + 1,
        maxParJour: formule.maxParJour,
        creneaux: formule.creneaux,
        dateDebut: saisie.dateDebut,
        dateFin,
        repris: true,
        venduParId: auteurId,
      },
    });

    if (saisie.montantPaye > 0) {
      await tx.paiement.create({
        data: { restaurantId, abonnementId: cle, montantFcfa: saisie.montantPaye, moyen: saisie.moyen, encaisseParId: auteurId, payeLe: saisie.dateDebut },
      });
      // Chiffres de ce jour déjà calculés : marqués trop anciens, ils le seront de nouveau (lib/stats/journalieres.ts).
      await tx.statJournaliere.updateMany({ where: { restaurantId, jour: saisie.dateDebut }, data: { updatedAt: saisie.dateDebut } });
    }

    let fin = saisie.dateFin;
    const prolongations: Prisma.ProlongationCreateManyInput[] = [];
    for (const [fermetureId, joursAjoutes] of joursParFermeture) {
      const nouvelleFin = ajouterJours(fin, joursAjoutes);
      prolongations.push({ restaurantId, abonnementId: cle, fermetureId, joursAjoutes, ancienneFin: fin, nouvelleFin });
      fin = nouvelleFin;
    }
    if (prolongations.length > 0) await tx.prolongation.createMany({ data: prolongations });

    await journaliser(
      {
        restaurantId,
        auteurId,
        action: "abonnement.repris",
        cible: `Abonnement:${cle}`,
        apres: {
          clientId, formule: formule.nom, prixFcfa: saisie.prixFcfa, recuFcfa: saisie.montantPaye, moyen: saisie.moyen, nombreRepas: illimitee ? null : saisie.nombreRepas ?? null,
          repasRestants: illimitee ? null : saisie.repasRestants ?? null, dateDebut: ecrireJour(saisie.dateDebut), dateFin: ecrireJour(dateFin),
        },
      },
      tx,
    );
    return { ok: true, dateFin };
  });
}

const NB_RECENTS = 10;

/** Derniers abonnements repris du cahier, et leur nombre total. */
export async function lireReprises(restaurantId: string) {
  const where = { restaurantId, repris: true, annuleLe: null };
  const [total, recents] = await Promise.all([
    db.abonnement.count({ where }),
    db.abonnement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: NB_RECENTS,
      select: { id: true, nomFormule: true, nombreRepas: true, repasRestants: true, dateFin: true, client: { select: { id: true, nom: true, telephone: true, telephone2: true } } },
    }),
  ]);
  return { total, recents };
}

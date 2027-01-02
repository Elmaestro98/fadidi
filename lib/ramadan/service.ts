import "server-only";
import type { Prisma } from "@prisma/client";
import { journaliser } from "@/lib/audit";
import { aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { ecrireJour } from "@/lib/fermetures/validation";
import { verrouillerDates } from "@/lib/fermetures/verrou";
import { lireHorairesRamadan, type HorairesRamadan } from "@/lib/ramadan/regles";

const CHAMPS = { id: true, dateDebut: true, dateFin: true, horaires: true } as const;
type Ligne = Prisma.PeriodeSpecialeGetPayload<{ select: typeof CHAMPS }>;
const decoder = (p: Ligne) => ({ ...p, horaires: lireHorairesRamadan(p.horaires) });
export type Periode = ReturnType<typeof decoder>;

/** Période Ramadan qui couvre ce jour, ou null : les horaires habituels s'appliquent alors tout seuls. */
export async function lirePeriodeDuJour(restaurantId: string, jour: Date): Promise<Periode | null> {
  const p = await db.periodeSpeciale.findFirst({ where: { restaurantId, annuleeLe: null, dateDebut: { lte: jour }, dateFin: { gte: jour } }, select: CHAMPS });
  return p && decoder(p);
}

/** Période en cours ou à venir : il n'y en a qu'une à la fois. */
export async function lirePeriodeOuverte(restaurantId: string, client: Prisma.TransactionClient = db): Promise<Periode | null> {
  const p = await client.periodeSpeciale.findFirst({ where: { restaurantId, annuleeLe: null, dateFin: { gte: aujourdhui() } }, orderBy: { dateDebut: "asc" }, select: CHAMPS });
  return p && decoder(p);
}

type Saisie = { debut: Date; fin: Date; horaires: HorairesRamadan };
type Auteur = { restaurantId: string; auteurId: string };
const pourJournal = (p: Saisie) => ({ dateDebut: ecrireJour(p.debut), dateFin: ecrireJour(p.fin), horaires: p.horaires });

/** Crée la période, ou modifie celle en cours ou à venir. */
export async function enregistrerPeriode({ restaurantId, auteurId }: Auteur, saisie: Saisie) {
  await db.$transaction(async (tx) => {
    await verrouillerDates(tx, restaurantId);
    const avant = await lirePeriodeOuverte(restaurantId, tx);
    const data = { dateDebut: saisie.debut, dateFin: saisie.fin, horaires: saisie.horaires };
    const { id } = avant
      ? await tx.periodeSpeciale.update({ where: { id: avant.id, restaurantId }, data, select: { id: true } })
      : await tx.periodeSpeciale.create({ data: { ...data, restaurantId, type: "RAMADAN", saisieParId: auteurId }, select: { id: true } });
    await journaliser(
      {
        restaurantId,
        auteurId,
        action: "ramadan.enregistre",
        cible: `PeriodeSpeciale:${id}`,
        avant: avant ? pourJournal({ ...avant, debut: avant.dateDebut, fin: avant.dateFin }) : undefined,
        apres: pourJournal(saisie),
      },
      tx,
    );
  });
}

/** Annule la période : les horaires habituels reviennent tout de suite. Les repas déjà pris ne changent pas. */
export async function annulerPeriode({ restaurantId, auteurId }: Auteur, id: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.periodeSpeciale.updateMany({ where: { id, restaurantId, annuleeLe: null }, data: { annuleeLe: new Date() } });
    if (count > 0) await journaliser({ restaurantId, auteurId, action: "ramadan.annule", cible: `PeriodeSpeciale:${id}` }, tx);
  });
}

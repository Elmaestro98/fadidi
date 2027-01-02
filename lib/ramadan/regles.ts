import type { Creneau } from "@prisma/client";
import { z } from "zod";
import { ajouterJours, aujourdhui, ecartJours, memeJour } from "@/lib/dates";
import { lireJour } from "@/lib/fermetures/validation";

/*
 * Mode Ramadan (F-53), adapté aux habitudes des restaurants : ils vendent toujours « repas » et « dîner », et
 * les deux se prennent surtout le soir, un peu avant ou après la rupture du jeûne. Ceux qui ne jeûnent pas
 * prennent leur repas à midi. Il n'y a donc ni formule ni service « ndogou » (écart avec le cahier 5.6).
 */

/** Début attendu, selon l'observation de la lune (cahier 5.6). Le gérant ajuste. */
export const DEBUT_PREVU = new Date("2027-02-08T00:00:00Z");
export const DUREE_PREVUE = 30;
const DUREE_MAX = 31;

const heure = z.string({ error: "heures" }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "heures" });
const service = z.object({ debut: heure, fin: heure });
/** MIDI : pour ceux qui ne jeûnent pas, null si le restaurant n'ouvre pas à midi. SOIR : repas et dîners. */
const horaires = z.object({ MIDI: service.nullable(), SOIR: service });
export type HorairesRamadan = z.infer<typeof horaires>;

export const HORAIRES_RAMADAN = { MIDI: { debut: "12:00", fin: "15:00" }, SOIR: { debut: "18:00", fin: "23:00" } };
export const lireHorairesRamadan = (json: unknown): HorairesRamadan => horaires.safeParse(json).data ?? HORAIRES_RAMADAN;

/**
 * Services où un abonnement est accepté pendant la période : un repas de midi se prend à midi ou le soir, au
 * choix du client chaque jour. Le nombre de repas et le maximum par jour ne changent pas.
 */
export function creneauxRamadan(creneaux: Creneau[]): Creneau[] {
  return creneaux.includes("MIDI") ? ["MIDI", "SOIR"] : creneaux;
}

/**
 * À quels menus correspondent les repas déjà pris aujourd'hui ? Un repas pris le soir est peut-être le « repas »
 * (menu de midi) : on compte d'abord un menu où le client avait choisi un plat, dans l'ordre de la journée.
 */
export function menusServis(servis: Creneau[], choisis: Creneau[]): Creneau[] {
  const pris: Creneau[] = servis.filter((c) => c === "MIDI");
  for (let n = servis.length - pris.length; n > 0; n--) {
    const restants = (["MIDI", "SOIR"] as const).filter((c) => !pris.includes(c));
    pris.push(restants.find((c) => choisis.includes(c)) ?? restants.at(0) ?? "SOIR");
  }
  return pris;
}

/** Plat à servir maintenant, d'après les choix du client et ce qu'il a déjà pris aujourd'hui. */
export function platAServir(choix: { creneau: Creneau; plat: string }[], servis: Creneau[], creneau: Creneau): string | null {
  const menu = creneau === "MIDI" ? "MIDI" : menusServis([...servis, creneau], choix.map((c) => c.creneau)).at(-1);
  return choix.find((c) => c.creneau === menu)?.plat ?? null;
}

/** Ce jour fait-il partie de la période ? */
export const dansPeriode = (periode: { dateDebut: Date; dateFin: Date } | null, jour: Date) => periode !== null && periode.dateDebut <= jour && jour <= periode.dateFin;

const date = z.string({ error: "dates" }).transform((v, ctx) => {
  const lue = lireJour(v);
  if (lue) return lue;
  ctx.addIssue({ code: "custom", message: "dates" });
  return z.NEVER;
});

/**
 * Validation du formulaire. Les messages sont des clés de messages/fr.json › ramadan.erreurs.
 * `debutActuel` : début de la période modifiée, qui a le droit d'être passé.
 */
export function schemaPeriode(debutActuel: Date | null, jourJ: Date = aujourdhui()) {
  return z.object({ debut: date, fin: date, horaires }).superRefine((v, ctx) => {
    const refuser = (champ: string, message: string) => ctx.addIssue({ code: "custom", path: [champ], message });
    if (v.debut < jourJ && !(debutActuel && memeJour(v.debut, debutActuel))) refuser("debut", "debutPasse");
    if (v.debut > ajouterJours(jourJ, 365)) refuser("debut", "dates");
    if (v.fin < v.debut) refuser("fin", "ordreDates");
    else if (v.fin < jourJ) refuser("fin", "finPassee");
    else if (ecartJours(v.debut, v.fin) >= DUREE_MAX) refuser("fin", "tropLong");

    // Les heures « HH:MM » se comparent comme du texte.
    const { MIDI, SOIR } = v.horaires;
    if (MIDI && MIDI.fin <= MIDI.debut) refuser("MIDI", "ordre");
    if (SOIR.fin <= SOIR.debut) refuser("SOIR", "ordre");
    else if (MIDI && SOIR.debut < MIDI.fin) refuser("SOIR", "chevauche");
  });
}

/** Assemble les champs du formulaire (« MIDI-debut »…) avant la validation. */
export function lireFormulaireRamadan(donnees: FormData) {
  const lire = (c: string) => ({ debut: donnees.get(`${c}-debut`), fin: donnees.get(`${c}-fin`) });
  return { debut: donnees.get("debut"), fin: donnees.get("fin"), horaires: { MIDI: donnees.get("MIDI-servi") === "on" ? lire("MIDI") : null, SOIR: lire("SOIR") } };
}

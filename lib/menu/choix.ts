import type { Creneau, StatutAbonnement } from "@prisma/client";
import { z } from "zod";
import { pauseDuJour, type PeriodePause } from "@/lib/abonnements/pause-regles";
import { memeJour } from "@/lib/dates";

/*
 * Règles du choix d'un plat. Un choix n'est qu'une intention : il ne décompte rien et ne réserve pas de repas.
 * Seul le scan décompte (règle absolue 3), avec ou sans choix.
 */

const heure = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** Restaurant.limitesChoix : heure limite, le jour même, pour chaque service. */
export const schemaLimites = z.object({ MIDI: heure, SOIR: heure });
export type Limites = z.infer<typeof schemaLimites>;
export const LIMITES_PROPOSEES: Limites = { MIDI: "10:00", SOIR: "16:00" };
export const lireLimites = (json: unknown): Limites => schemaLimites.safeParse(json).data ?? LIMITES_PROPOSEES;

export function limitePassee(jour: Date, creneau: Creneau, limites: Limites, maintenant: Date): boolean {
  const [h, m] = limites[creneau].split(":").map(Number);
  return maintenant.getTime() >= jour.getTime() + (h * 60 + m) * 60_000;
}

export type AbonnementChoix = {
  statut: StatutAbonnement;
  dateDebut: Date;
  dateFin: Date;
  creneaux: Creneau[];
  maxParJour: number;
  /** Null : repas illimités. */
  repasRestants: number | null;
  /** Pauses non annulées (F-10). */
  pauses?: PeriodePause[];
};

type Service = { jour: Date; creneau: Creneau };
export type SituationChoix = {
  abonnements: AbonnementChoix[];
  /** Choix du client à partir d'aujourd'hui, tous services confondus. */
  choix: Service[];
  /** Services déjà pris aujourd'hui. */
  servis: Creneau[];
  aujourdhui: Date;
};

export type RefusChoix = "tropTard" | "abonnement" | "pause" | "creneau" | "epuise" | "dejaServi" | "maxParJour" | "repasRestants";

/** Pourquoi ce client ne peut-il pas choisir un plat pour ce service ? Null s'il le peut. */
export function refusChoix({ jour, creneau }: Service, situation: SituationChoix, limites: Limites, maintenant: Date): RefusChoix | null {
  if (limitePassee(jour, creneau, limites, maintenant)) return "tropTard";

  // Mêmes abonnements que le scan ce jour-là : ceux en cours, sinon le renouvellement qui démarrerait (cahier 5.2).
  const valides = situation.abonnements.filter((a) => a.statut === "ACTIF" && a.dateFin >= jour).sort((x, y) => x.dateDebut.getTime() - y.dateDebut.getTime());
  const enCours = valides.filter((a) => a.dateDebut <= jour);
  const possibles = enCours.length > 0 ? enCours : valides.slice(0, 1);
  if (possibles.length === 0) return "abonnement";
  const candidats = possibles.filter((a) => !pauseDuJour(a.pauses, jour));
  if (candidats.length === 0) return "pause";
  const convenables = candidats.filter((a) => a.creneaux.includes(creneau));
  if (convenables.length === 0) return "creneau";
  if (!convenables.some((a) => a.repasRestants === null || a.repasRestants > 0)) return "epuise";

  const servisLe = (j: Date) => (memeJour(j, situation.aujourdhui) ? situation.servis : []);
  if (servisLe(jour).includes(creneau)) return "dejaServi";
  // Un plat choisi puis servi ne compte qu'une fois.
  const enAttente = situation.choix.filter((c) => !(memeJour(c.jour, jour) && c.creneau === creneau) && !servisLe(c.jour).includes(c.creneau));
  const pris = servisLe(jour).length + enAttente.filter((c) => memeJour(c.jour, jour)).length;
  if (pris >= candidats.reduce((n, a) => n + a.maxParJour, 0)) return "maxParJour";

  if (candidats.some((a) => a.repasRestants === null)) return null;
  const restants = valides.reduce((n, a) => n + (a.repasRestants ?? 0), 0);
  return enAttente.length >= restants ? "repasRestants" : null;
}

import type { Creneau, StatutAbonnement } from "@prisma/client";
import { pauseDuJour, type PeriodePause } from "@/lib/abonnements/pause-regles";

export type AbonnementScan = {
  id: string;
  statut: StatutAbonnement;
  dateDebut: Date;
  dateFin: Date;
  creneaux: Creneau[];
  maxParJour: number;
  /** Null : repas illimités. */
  repasRestants: number | null;
  /** Repas non annulés déjà pris aujourd'hui sur cet abonnement. */
  prisAujourdhui: number;
  /** Pauses non annulées (F-10). */
  pauses?: PeriodePause[];
};

export type Decision<A> =
  /** `avancer` : renouvellement déjà payé, à démarrer aujourd'hui car le précédent est épuisé. */
  | { ok: true; abonnement: A; avancer: boolean }
  | { ok: false; motif: "aucun" | "expire" | "pause" | "ferme" | "creneau" | "maxParJour" | "epuise"; abonnement: A | null };

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/** Heures d'un service ; `jours` absent : servi tous les jours (Ramadan). */
type Service = { debut: string; fin: string; jours?: number[] };

/**
 * Midi ou soir ? D'après les horaires du restaurant (F-47), ou ceux du Ramadan (F-53). Un client servi un peu
 * en avance ou en retard n'est pas refusé : la bascule se fait au milieu de la pause entre les deux services.
 * Sans horaires enregistrés, la bascule est à 17 h.
 */
export function creneauCourant(horaires: Record<Creneau, Service | null> | null, maintenant: Date): Creneau {
  const jour = maintenant.getUTCDay() || 7;
  const servis = (["MIDI", "SOIR"] as const).filter((c) => {
    const s = horaires?.[c];
    return s ? (s.jours?.includes(jour) ?? true) : false;
  });
  if (servis.length === 1) return servis[0];
  const bascule = horaires?.MIDI && horaires.SOIR ? (minutes(horaires.MIDI.fin) + minutes(horaires.SOIR.debut)) / 2 : 17 * 60;
  return maintenant.getUTCHours() * 60 + maintenant.getUTCMinutes() < bascule ? "MIDI" : "SOIR";
}

/** Plus le contrôle est tardif, plus le motif est utile au serveur (cahier 5.4). */
const RANG = { creneau: 1, maxParJour: 2, epuise: 3 } as const;

/**
 * Quel abonnement décompter, ou pourquoi refuser ? Ordre du cahier 5.4 : abonnement actif, restaurant
 * ouvert, créneau autorisé, maximum du jour, repas restants. Parmi plusieurs abonnements actifs, celui qui
 * expire le plus tôt ; s'il ne convient pas (pause, créneau, maximum), le suivant est essayé. Un abonnement en
 * pause ne fait pas démarrer le renouvellement : c'est au gérant d'arrêter la pause.
 */
export function choisirAbonnement<A extends AbonnementScan>(params: { abonnements: A[]; creneauxFermes: Creneau[]; creneau: Creneau; jourJ: Date }): Decision<A> {
  const { abonnements, creneauxFermes, creneau, jourJ } = params;
  const valides = abonnements.filter((a) => a.statut === "ACTIF" && a.dateFin >= jourJ).sort((x, y) => x.dateFin.getTime() - y.dateFin.getTime());
  const enCours = valides.filter((a) => a.dateDebut <= jourJ);
  const avancer = enCours.length === 0;
  const possibles = avancer ? valides.sort((x, y) => x.dateDebut.getTime() - y.dateDebut.getTime()).slice(0, 1) : enCours;
  const candidats = possibles.filter((a) => !pauseDuJour(a.pauses, jourJ));

  if (candidats.length === 0 && possibles.length > 0) return { ok: false, motif: "pause", abonnement: possibles[0] };
  if (candidats.length === 0) {
    const passes = abonnements.filter((a) => a.statut !== "ANNULE").sort((x, y) => y.dateFin.getTime() - x.dateFin.getTime());
    const dernier = passes.at(0) ?? null;
    if (!dernier) return { ok: false, motif: "aucun", abonnement: null };
    return { ok: false, motif: dernier.statut === "EPUISE" ? "epuise" : "expire", abonnement: dernier };
  }
  if (creneauxFermes.includes(creneau)) return { ok: false, motif: "ferme", abonnement: candidats[0] };

  // Renouvellement avancé : les repas pris aujourd'hui sur l'ancien abonnement comptent dans son maximum.
  const prisTotal = abonnements.reduce((n, a) => n + a.prisAujourdhui, 0);
  let refus: Extract<Decision<A>, { ok: false }> | null = null;
  for (const a of candidats) {
    const motif = !a.creneaux.includes(creneau)
      ? "creneau"
      : (avancer ? prisTotal : a.prisAujourdhui) >= a.maxParJour
        ? "maxParJour"
        : a.repasRestants !== null && a.repasRestants <= 0
          ? "epuise"
          : null;
    if (motif === null) return { ok: true, abonnement: a, avancer };
    if (!refus || RANG[motif] > RANG[refus.motif as keyof typeof RANG]) refus = { ok: false, motif, abonnement: a };
  }
  return refus!;
}

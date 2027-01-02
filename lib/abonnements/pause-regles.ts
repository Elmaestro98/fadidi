import { z } from "zod";
import { ajouterJours, ecartJours, jour } from "@/lib/dates";
import { dateSaisie, JOURS_APRES_COUP } from "@/lib/fermetures/validation";

/** Jours de pause, dernier inclus. */
export type PeriodePause = { dateDebut: Date; dateFin: Date };

/** Réponse d'un formulaire de pause. */
export type EtatPause = { ok: boolean; message?: string; erreurs?: Partial<Record<"dateDebut" | "dateFin" | "motif", string>> };

/** Plus long, mieux vaut annuler l'abonnement : garde-fou contre une faute de frappe. */
export const DUREE_MAX_PAUSE = 60;
export const MOTIFS_PAUSE = ["VOYAGE", "MALADIE", "AUTRE"] as const;

/** La pause qui couvre ce jour, ou null. */
export function pauseDuJour<P extends PeriodePause>(pauses: P[] | undefined, date: Date): P | null {
  const d = jour(date);
  return pauses?.find((p) => p.dateDebut <= d && d <= p.dateFin) ?? null;
}

/** Condition Prisma : pauses non annulées qui couvrent ce jour. */
export const couvrant = (date: Date) => ({ annuleeLe: null, dateDebut: { lte: date }, dateFin: { gte: date } });
/** À ajouter au `select` d'un abonnement pour que statutReel sache s'il est en pause ce jour-là. */
export const pausesDu = (date: Date) => ({ where: couvrant(date), select: { dateDebut: true, dateFin: true } });

/** Ce que le gérant peut faire d'une pause : arrêter celle en cours, annuler celle à venir ou tout juste finie. */
export function actionPause({ dateDebut, dateFin }: PeriodePause, auj: Date): "reprendre" | "annuler" | null {
  if (dateFin < ajouterJours(auj, -JOURS_APRES_COUP)) return null;
  return dateDebut < auj && dateFin >= auj ? "reprendre" : "annuler";
}

/** Validation d'une pause (F-10). Les messages sont des clés de messages/fr.json › pause.erreurs. */
export const schemaPause = (auj: Date) =>
  z.object({ dateDebut: dateSaisie("dateDebut"), dateFin: dateSaisie("dateFin"), motif: z.enum(MOTIFS_PAUSE, { error: "motif" }) }).superRefine((v, ctx) => {
    const refuser = (champ: "dateDebut" | "dateFin", cle: string) => ctx.addIssue({ code: "custom", path: [champ], message: cle });
    if (v.dateDebut < ajouterJours(auj, -JOURS_APRES_COUP)) refuser("dateDebut", "tropTard");
    if (v.dateFin < v.dateDebut) refuser("dateFin", "ordre");
    else if (ecartJours(v.dateDebut, v.dateFin) >= DUREE_MAX_PAUSE) refuser("dateFin", "tropLong");
  });

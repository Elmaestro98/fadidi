/**
 * Mise en forme des nombres et dates pour l'affichage (règle absolue 7 : montants entiers en FCFA,
 * dates stockées en UTC, identique à l'heure de Dakar). Toujours passer par ces fonctions.
 */

const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** 25000 donne « 25 000 FCFA ». Refuse les montants non entiers (jamais de float pour l'argent). */
export function formaterFcfa(montant: number): string {
  if (!Number.isInteger(montant)) throw new Error("Montant FCFA non entier");
  return `${nombre.format(montant)}\u00a0FCFA`;
}

/** 1234 donne « 1 234 ». */
export function formaterNombre(valeur: number): string {
  return nombre.format(valeur);
}

const dateCourte = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", day: "numeric", month: "long", year: "numeric" });

/** Date du jour lisible : « 3 janvier 2027 ». */
export function formaterDate(date: Date): string {
  return dateCourte.format(date);
}

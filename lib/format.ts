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

const jourMois = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", day: "numeric", month: "long" });

/** Date sans l'année, pour les listes : « 16 janvier ». */
export function formaterJour(date: Date): string {
  return jourMois.format(date);
}

const heure = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", hour: "2-digit", minute: "2-digit" });

/** Heure seule : « 13:22 ». */
export function formaterHeure(date: Date): string {
  return heure.format(date);
}

/** Jour et heure d'un repas ou d'un paiement : « 26 décembre, 13:22 ». */
export function formaterMoment(date: Date): string {
  return `${jourMois.format(date)}, ${heure.format(date)}`;
}

const jourSemaine = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", weekday: "long", day: "numeric", month: "long" });

/** « jeudi 31 décembre ». */
export function formaterJourSemaine(date: Date): string {
  return jourSemaine.format(date);
}

const moisAnnee = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", month: "long", year: "numeric" });

/** « décembre 2026 ». */
export function formaterMois(date: Date): string {
  return moisAnnee.format(date);
}

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

/** Graduations d'un graphique : 25000 donne « 25 k ». Jamais pour un montant à lire précisément. */
export function formaterCompact(valeur: number): string {
  return compact.format(valeur);
}

const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Moyenne : 2.5 donne « 2,5 ». Jamais pour de l'argent. */
export function formaterDecimal(valeur: number): string {
  return decimal.format(valeur);
}

const jourCourt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", day: "numeric", month: "short" });

/** Graduations d'un graphique : « 26 déc. ». */
export function formaterJourCourt(date: Date): string {
  return jourCourt.format(date);
}

const jourBref = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", weekday: "short", day: "numeric" });

/** Boutons d'une semaine : « sam. 2 ». */
export function formaterJourBref(date: Date): string {
  return jourBref.format(date);
}

const dateChiffres = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Dakar", day: "2-digit", month: "2-digit", year: "numeric" });

/** Date en chiffres, pour les tableaux serrés des exports : « 26/12/2026 ». */
export function formaterDateCourte(date: Date): string {
  return dateChiffres.format(date);
}

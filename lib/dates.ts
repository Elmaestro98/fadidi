/**
 * Jours calendaires (règle absolue 7) : une date « jour » est un Date à minuit UTC, ce qui correspond
 * à minuit à Dakar (UTC+0, sans heure d'été). Prisma les lit et les écrit ainsi dans les colonnes @db.Date.
 */

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

/** Ramène un instant à son jour (minuit UTC = minuit à Dakar). */
export function jour(instant: Date): Date {
  return new Date(Date.UTC(instant.getUTCFullYear(), instant.getUTCMonth(), instant.getUTCDate()));
}

/** Aujourd'hui à Dakar. */
export function aujourdhui(): Date {
  return jour(new Date());
}

/** Décale un jour de n jours (n peut être négatif). */
export function ajouterJours(date: Date, n: number): Date {
  return new Date(jour(date).getTime() + n * MS_PAR_JOUR);
}

/** Nombre de jours de a à b (b − a). */
export function ecartJours(a: Date, b: Date): number {
  return Math.round((jour(b).getTime() - jour(a).getTime()) / MS_PAR_JOUR);
}

/** Même jour calendaire. */
export function memeJour(a: Date, b: Date): boolean {
  return jour(a).getTime() === jour(b).getTime();
}

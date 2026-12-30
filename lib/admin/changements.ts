export type Changement = { cle: string; avant: string | null; apres: string | null };

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function ecrire(cle: string, valeur: unknown): string | null {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  // Le super-admin suit les actions : il n'a pas besoin de lire les numéros des clients.
  if (/^telephone/i.test(cle)) return "•••";
  return typeof valeur === "object" ? JSON.stringify(valeur) : String(valeur);
}

/** Lignes « champ : avant → après » d'une entrée du journal, sans les identifiants techniques. */
export function lireChangements(avant: unknown, apres: unknown): Changement[] {
  const a = estObjet(avant) ? avant : {};
  const b = estObjet(apres) ? apres : {};
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((cle) => !/Id$/.test(cle))
    .map((cle) => ({ cle, avant: ecrire(cle, a[cle]), apres: ecrire(cle, b[cle]) }))
    .filter((c) => c.avant !== null || c.apres !== null);
}

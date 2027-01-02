const simplifier = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Chaque mot cherché est-il dans le texte ? Sans tenir compte des accents, des majuscules ni de l'ordre. */
export function contient(texte: string, recherche: string): boolean {
  const simple = simplifier(texte);
  return simplifier(recherche.trim())
    .split(/\s+/)
    .every((mot) => simple.includes(mot));
}

/**
 * Le client correspond-il à la recherche ? Par nom, sans tenir compte des accents ni de l'ordre des mots
 * (« diop awa »), ou par numéro, avec ou sans espaces et indicatif.
 */
export function correspond(client: { nom: string; telephone: string | null; telephone2: string | null }, recherche: string): boolean {
  const saisie = recherche.trim();
  if (!saisie) return true;
  if (/^[+\d\s.\-()]+$/.test(saisie)) {
    const chiffres = saisie.replace(/\D/g, "").replace(/^(00)?221/, "");
    return [client.telephone, client.telephone2].some((tel) => tel?.replace(/^\+221/, "").includes(chiffres));
  }
  return contient(client.nom, saisie);
}

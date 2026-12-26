const simplifier = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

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
  const nom = simplifier(client.nom);
  return simplifier(saisie)
    .split(/\s+/)
    .every((mot) => nom.includes(mot));
}

/** Une photo est réduite sur le téléphone avant l'envoi ; une Server Action refuse plus de 1 Mo. */
export const TAILLE_MAX = 900_000;
export const COTE_MAX = 1200;

/** « plats » : visibles de tous. « clients » : seulement par app/api/client-photos, qui vérifie la personne. */
export type DossierPhotos = "plats" | "clients";

/** Nom créé par le serveur : impossible à deviner, et sans chemin. */
export const NOM_PHOTO = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/;

/** Les premiers octets disent la vraie nature du fichier, contrairement à son nom. */
export const estJpeg = (octets: Uint8Array) => octets.length > 3 && octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff;

/** Dimensions réduites pour que le plus grand côté ne dépasse pas `max`. Ne grandit jamais une image. */
export function reduire(largeur: number, hauteur: number, max: number = COTE_MAX): { largeur: number; hauteur: number } {
  const rapport = Math.min(1, max / Math.max(largeur, hauteur));
  return { largeur: Math.max(1, Math.round(largeur * rapport)), hauteur: Math.max(1, Math.round(hauteur * rapport)) };
}

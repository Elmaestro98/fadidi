/** Une photo est réduite sur le téléphone avant l'envoi ; une Server Action refuse plus de 1 Mo. */
export const TAILLE_MAX = 900_000;
export const COTE_MAX = 1200;

/** « plats » : photos des plats, logos des restaurants et images du menu, visibles de tous. « clients » : seulement par app/api/client-photos, qui vérifie la personne. */
export type DossierPhotos = "plats" | "clients";

/** Nom créé par le serveur : impossible à deviner, et sans chemin. */
export const NOM_PHOTO = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/;

/** Les premiers octets disent la vraie nature du fichier, contrairement à son nom. */
export const estJpeg = (octets: Uint8Array) => octets.length > 3 && octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff;

/** Côté du logo enregistré, en pixels : net partout, même sur l'image du menu. */
export const COTE_LOGO = 512;

/** Place une image entière, centrée, dans un carré : un logo n'est jamais coupé. */
export function centrer(largeur: number, hauteur: number, cote: number): { x: number; y: number; l: number; h: number } {
  const rapport = cote / Math.max(largeur, hauteur);
  const l = largeur * rapport;
  const h = hauteur * rapport;
  return { x: (cote - l) / 2, y: (cote - h) / 2, l, h };
}

/** Dimensions réduites pour que le plus grand côté ne dépasse pas `max`. Ne grandit jamais une image. */
export function reduire(largeur: number, hauteur: number, max: number = COTE_MAX): { largeur: number; hauteur: number } {
  const rapport = Math.min(1, max / Math.max(largeur, hauteur));
  return { largeur: Math.max(1, Math.round(largeur * rapport)), hauteur: Math.max(1, Math.round(hauteur * rapport)) };
}

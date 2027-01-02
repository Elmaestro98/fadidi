/*
 * Calculs de l'image du menu à partager (F-52), sans dessin : couleurs lisibles, cadrage des photos, retours à
 * la ligne. Le dessin lui-même est dans app/(gerant)/menu/dessiner-affiche.ts.
 */
export const FORMATS = {
  /** Statut WhatsApp et stories : haut et bas laissés libres, l'application y pose ses boutons. */
  statut: { largeur: 1080, hauteur: 1920, haut: 200, bas: 240, photosMax: 6 },
  /** Publication Instagram ou Facebook. */
  carre: { largeur: 1080, hauteur: 1080, haut: 64, bas: 64, photosMax: 4 },
} as const;
export type FormatAffiche = keyof typeof FORMATS;

export const MODELES = ["photos", "vedette", "liste"] as const;
export type ModeleAffiche = (typeof MODELES)[number];

/** Cahier, section 4.6 : une image légère passe bien en 3G. */
export const POIDS_MAX = 300_000;

/** Textes posés sur les couleurs du restaurant, qui peuvent être n'importe lesquelles. */
export const CLAIR = "#fbf3e7";
export const FONCE = "#14201b";

function luminance(hex: string): number {
  const [r, v, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

/** Contraste entre deux couleurs « #rrggbb », de 1 (identiques) à 21. */
export function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

/** Texte crème ou foncé : celui qui se lit le mieux sur ce fond. */
export const texteSur = (fond: string) => (contraste(CLAIR, fond) >= contraste(FONCE, fond) ? CLAIR : FONCE);

/** La couleur secondaire si elle se lit en grand sur la principale, sinon la couleur du texte. */
export const accentSur = (secondaire: string, fond: string) => (contraste(secondaire, fond) >= 3 ? secondaire : texteSur(fond));

type Rectangle = { x: number; y: number; l: number; h: number };

/** Partie de la photo à garder pour remplir un cadre sans la déformer : le centre. */
export function cadrer(largeur: number, hauteur: number, cadre: { l: number; h: number }): Rectangle {
  const echelle = Math.max(cadre.l / largeur, cadre.h / hauteur);
  const [l, h] = [cadre.l / echelle, cadre.h / echelle];
  return { x: (largeur - l) / 2, y: (hauteur - h) / 2, l, h };
}

/** Cases d'une grille à deux colonnes. Si le nombre est impair, la première case est en grand, sur toute la largeur. */
export function grille(n: number, zone: Rectangle, ecart: number): Rectangle[] {
  const demi = (zone.l - ecart) / 2;
  const seule = n % 2;
  const rangs = Math.floor(n / 2);
  const libre = zone.h - ecart * (rangs + seule - 1);
  // La grande case est un peu plus haute que les autres.
  const h = rangs === 0 ? 0 : libre / (rangs + seule * 1.3);
  const hGrande = libre - h * rangs;
  return Array.from({ length: n }, (_, i) => {
    if (seule && i === 0) return { x: zone.x, y: zone.y, l: zone.l, h: hGrande };
    const k = i - seule;
    return { x: zone.x + (k % 2) * (demi + ecart), y: zone.y + seule * (hGrande + ecart) + Math.floor(k / 2) * (h + ecart), l: demi, h };
  });
}

/** Coupe un texte en lignes qui tiennent dans la largeur ; la dernière finit par « … » s'il en reste. */
export function couperLignes(texte: string, largeur: number, max: number, mesurer: (t: string) => number): string[] {
  const lignes: string[] = [];
  let courante = "";
  for (const mot of texte.split(/\s+/).filter(Boolean)) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (courante && mesurer(essai) > largeur) {
      lignes.push(courante);
      courante = mot;
    } else courante = essai;
  }
  if (courante) lignes.push(courante);
  const gardees = lignes.slice(0, max);
  return gardees.map((ligne, i) => {
    const coupee = i === gardees.length - 1 && lignes.length > max;
    if (!coupee && mesurer(ligne) <= largeur) return ligne;
    // « … » prend aussi de la place : on raccourcit jusqu'à ce que l'ensemble tienne.
    let debut = ligne;
    while (debut.length > 1 && mesurer(`${debut}…`) > largeur) debut = debut.slice(0, -1).trimEnd();
    return `${debut}…`;
  });
}

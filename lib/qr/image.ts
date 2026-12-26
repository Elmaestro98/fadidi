import QRCode from "qrcode";

export type ImageQr = {
  /** Côté du dessin en modules, marge blanche comprise. */
  cote: number;
  /** Tracé SVG des modules sombres. */
  trace: string;
};

/** Marge claire exigée par la norme pour que les téléphones repèrent le code. */
const MARGE = 4;

/**
 * Dessine un QR code sous forme de tracé SVG. Sur le serveur pour les QR de connexion ; dans le téléphone
 * seulement pour le QR repas, qui doit se redessiner sans réseau. Correction « L » : l'écran n'est jamais abîmé, et les carrés sont plus gros à scanner.
 */
export function dessinerQr(texte: string): ImageQr {
  const { modules } = QRCode.create(texte, { errorCorrectionLevel: "L" });
  let trace = "";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (!modules.get(y, x)) continue;
      let largeur = 1;
      while (x + largeur < modules.size && modules.get(y, x + largeur)) largeur++;
      trace += `M${x + MARGE} ${y + MARGE}h${largeur}v1h-${largeur}z`;
      x += largeur - 1;
    }
  }
  return { cote: modules.size + 2 * MARGE, trace };
}

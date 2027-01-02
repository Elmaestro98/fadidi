import { COTE_MAX, reduire, TAILLE_MAX } from "@/lib/photos/regles";

/**
 * Réduit une photo dans le navigateur : quelques Mo deviennent environ 200 Ko, ce qui passe en 3G. La photo est
 * redessinée, donc le lieu et l'appareil écrits par le téléphone dans le fichier disparaissent. Null si illisible.
 */
export async function preparerPhoto(fichier: File, coteMax: number = COTE_MAX): Promise<Blob | null> {
  try {
    const image = await createImageBitmap(fichier);
    const { largeur, hauteur } = reduire(image.width, image.height, coteMax);
    const toile = document.createElement("canvas");
    toile.width = largeur;
    toile.height = hauteur;
    const dessin = toile.getContext("2d");
    if (!dessin) return null;
    dessin.drawImage(image, 0, 0, largeur, hauteur);
    image.close();
    for (const qualite of [0.8, 0.6, 0.4]) {
      const photo = await new Promise<Blob | null>((finir) => toile.toBlob(finir, "image/jpeg", qualite));
      if (photo && photo.size <= TAILLE_MAX) return photo;
    }
    return null;
  } catch {
    return null;
  }
}

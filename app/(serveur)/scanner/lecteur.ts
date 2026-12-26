/** Lit le premier QR visible dans l'image de la caméra (ou une capture collée) ; null s'il n'y en a pas. */
export type Lecteur = (image: HTMLVideoElement | ImageBitmap) => Promise<string | null>;

type Detecteur = { detect(source: HTMLVideoElement | ImageBitmap): Promise<{ rawValue: string }[]> };
type ClasseDetecteur = { new (options: { formats: string[] }): Detecteur; getSupportedFormats(): Promise<string[]> };

/**
 * Lecteur de QR. Chrome sur Android en a un, rapide et sans rien télécharger. Ailleurs (iPhone, ordinateur),
 * on charge la bibliothèque prévue au cahier, servie par notre site et seulement à ce moment-là.
 */
export async function creerLecteur(): Promise<Lecteur> {
  const integre = (globalThis as { BarcodeDetector?: ClasseDetecteur }).BarcodeDetector;
  const formats = integre ? await integre.getSupportedFormats().catch(() => []) : [];
  let detecteur: Detecteur;
  if (integre && formats.includes("qr_code")) {
    detecteur = new integre({ formats: ["qr_code"] });
  } else {
    const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
    await prepareZXingModule({ overrides: { locateFile: (fichier: string, prefixe: string) => (fichier.endsWith(".wasm") ? "/lecteur-qr/zxing_reader.wasm" : prefixe + fichier) }, fireImmediately: true });
    detecteur = new BarcodeDetector({ formats: ["qr_code"] });
  }
  return async (image) => (await detecteur.detect(image)).at(0)?.rawValue ?? null;
}

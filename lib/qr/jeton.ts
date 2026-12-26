/**
 * Jeton du QR repas (cahier 5.3), fabriqué par le téléphone et vérifié par le serveur.
 * Ce fichier sert des deux côtés : il ne contient et ne lit aucun secret.
 *
 *   F1.<appareil>.<restaurant>.<fenêtre>.<signature>
 *
 * - appareil : AppareilClient, qui désigne le client (jamais son nom ni son numéro dans le code) ;
 * - fenêtre : numéro de la tranche de 30 secondes, en base 36 ;
 * - signature : HMAC-SHA256 avec la graine de l'appareil, raccourcie à 128 bits.
 * Le numéro unique du jeton est « appareil + fenêtre » : un appareil ne valide qu'un repas par tranche.
 */
export const DUREE_FENETRE_MS = 30_000;
const PREFIXE = "F1";
const OCTETS_SIGNATURE = 16;

export const fenetreDe = (instantMs: number) => Math.floor(instantMs / DUREE_FENETRE_MS);

function versBase64Url(octets: Uint8Array): string {
  return btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function depuisBase64Url(texte: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(texte.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}

/** Transforme la graine reçue du serveur en clé que le navigateur ne laisse plus relire. */
export function importerGraine(graine: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", depuisBase64Url(graine), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

/** Fabrique le texte du QR pour une tranche de 30 secondes. Fonctionne sans réseau. */
export async function fabriquerJeton(cle: CryptoKey, appareilId: string, restaurantId: string, fenetre: number): Promise<string> {
  const contenu = [PREFIXE, appareilId, restaurantId, fenetre.toString(36)].join(".");
  const signature = await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(contenu));
  return `${contenu}.${versBase64Url(new Uint8Array(signature).slice(0, OCTETS_SIGNATURE))}`;
}

export type JetonLu = { contenu: string; appareilId: string; restaurantId: string; fenetre: number; signature: string };

/** Découpe un texte scanné ; null si ce n'est pas un QR repas Fadidi. Ne dit PAS s'il est authentique. */
export function lireJeton(texte: string): JetonLu | null {
  const m = /^(F1\.([a-z0-9]{20,32})\.([a-z0-9]{20,32})\.([a-z0-9]{1,8}))\.([A-Za-z0-9_-]{22})$/.exec(texte);
  return m && { contenu: m[1], appareilId: m[2], restaurantId: m[3], fenetre: parseInt(m[4], 36), signature: m[5] };
}

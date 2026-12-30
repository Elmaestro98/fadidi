import { effacerCles } from "@/lib/hors-ligne/cle-qr";
import { CACHE_PAGES } from "@/lib/hors-ligne/pages";

/**
 * À la déconnexion : retire du téléphone les pages personnelles et la clé du QR. Les scans en attente restent :
 * ils représentent des repas servis, et partiront quand le même serveur se reconnectera.
 */
export async function effacerHorsLigne() {
  await Promise.allSettled([effacerCles(), "caches" in window ? caches.delete(CACHE_PAGES) : null]);
}

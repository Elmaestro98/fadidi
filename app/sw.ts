/// <reference lib="webworker" />
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist, StaleWhileRevalidate, type PrecacheEntry, type SerwistPlugin } from "serwist";
import { CACHE_PAGES, CACHE_SECOURS, PAGE_SECOURS, PAGES_GARDEES, type MessageServiceWorker } from "@/lib/hors-ligne/pages";

import type { MessagePush } from "@/lib/notifications/regles";

/*
 * Service worker (lot 9) : ouvre « Mon QR » et le scanner sans réseau. Actif seulement après « npm run build ».
 * Rien n'est téléchargé d'avance, sauf la page de secours : le public est en 3G. Seules les pages de
 * PAGES_GARDEES sont enregistrées ; jamais les chiffres du gérant, ni les réponses de /api.
 */
declare const self: ServiceWorkerGlobalScope & { __SW_MANIFEST: (PrecacheEntry | string)[] | undefined };

const memeSite = (url: URL) => url.origin === self.location.origin;

/** Une page de connexion ou de refus ne doit jamais être gardée à la place de la page demandée. */
const seulementReussies: SerwistPlugin = {
  cacheWillUpdate: async ({ response }) => (response.status === 200 && !response.redirected ? response : null),
  fetchDidSucceed: async ({ request, response }) => {
    // La page renvoie ailleurs (déconnexion, accès retiré, autre compte) : l'ancienne copie est effacée.
    if (response.type === "opaqueredirect") await (await caches.open(CACHE_PAGES)).delete(request, { ignoreSearch: true });
    return response;
  },
};
const versSecours: SerwistPlugin = { handlerDidError: async () => Response.redirect(PAGE_SECOURS, 302) };

const pages = new NetworkFirst({ cacheName: CACHE_PAGES, networkTimeoutSeconds: 10, plugins: [seulementReussies, versSecours] });
const secours = new NetworkFirst({ cacheName: CACHE_SECOURS, networkTimeoutSeconds: 5, plugins: [seulementReussies] });
const autresPages = new NetworkOnly({ plugins: [versSecours] });

/** Fichiers de Next.js : leur nom change avec leur contenu, une copie est donc toujours bonne. */
const programmes = new CacheFirst({
  cacheName: "fadidi-programmes",
  plugins: [
    // Le même fichier est demandé sous deux écritures : « (client) » et « %28client%29 ».
    { cacheKeyWillBeUsed: async ({ request }) => self.location.origin + decodeURIComponent(new URL(request.url).pathname) },
    new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 60 * 24 * 60 * 60, purgeOnQuotaError: true }),
  ],
});

/** Enregistre une page et les fichiers dont elle a besoin, sans attendre que la personne la rouvre. */
async function garder(page: string, event: ExtendableEvent) {
  const reponse = await fetch(page, { credentials: "same-origin" });
  if (!reponse.ok || reponse.redirected) return;
  const html = await reponse.clone().text();
  const fichiers = new Set([...html.matchAll(/static\/[\w%()[\]@.\/~-]+?\.(?:js|css|woff2)\b/g)].map(([chemin]) => decodeURIComponent(chemin)));
  await Promise.all(
    [...fichiers].map(async (chemin) => {
      const [reponseFichier, fini] = programmes.handleAll({ event, request: new Request(`/_next/${chemin}`) });
      await reponseFichier;
      await fini;
    }),
  );
  // En dernier : une page n'est gardée que si tous ses fichiers le sont.
  await (await caches.open(page === PAGE_SECOURS ? CACHE_SECOURS : CACHE_PAGES)).put(page, reponse);
}

const garderSansErreur = (page: string, event: ExtendableEvent) => garder(page, event).catch(() => console.warn("Page non gardée hors ligne", page));

self.addEventListener("install", (event) => event.waitUntil(garderSansErreur(PAGE_SECOURS, event)));
self.addEventListener("message", (event) => {
  const message = event.data as MessageServiceWorker | null;
  const page = message?.type === "garder" ? PAGES_GARDEES.find((p) => p === message.page) : undefined;
  if (page) event.waitUntil(Promise.all([garderSansErreur(page, event), garderSansErreur(PAGE_SECOURS, event)]));
});

/** Notification reçue du serveur (lib/notifications). Le navigateur exige d'en montrer une à chaque message. */
self.addEventListener("push", (event) => {
  let message: Partial<MessagePush> = {};
  try {
    message = event.data?.json() as Partial<MessagePush>;
  } catch {
    // Message illisible : on affiche quand même le nom de l'application.
  }
  event.waitUntil(
    self.registration.showNotification(message.titre ?? "Fadidi", { body: message.corps, icon: "/icons/icon-192.png", tag: message.sujet, data: message.page, lang: "fr" }),
  );
});

/** Appui sur la notification : revient à Fadidi s'il est ouvert, sinon l'ouvre. Jamais un autre site. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(typeof event.notification.data === "string" ? event.notification.data : "/home", self.location.origin);
  if (!memeSite(url)) return;
  event.waitUntil(
    (async () => {
      const [ouverte] = await self.clients.matchAll({ type: "window" });
      if (!ouverte) return void (await self.clients.openWindow(url.href));
      await ouverte.focus();
      await ouverte.navigate(url.href).catch(() => null);
    })(),
  );
});

new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    { matcher: ({ url }) => memeSite(url) && url.pathname.startsWith("/_next/static/"), handler: programmes },
    { matcher: ({ url }) => memeSite(url) && /^\/(logo|icons|lecteur-qr)\//.test(url.pathname), handler: new StaleWhileRevalidate({ cacheName: "fadidi-images" }) },
    { matcher: ({ request, url }) => request.mode === "navigate" && memeSite(url) && url.pathname === PAGE_SECOURS, handler: secours },
    { matcher: ({ request, url }) => request.mode === "navigate" && memeSite(url) && PAGES_GARDEES.some((p) => p === url.pathname), handler: pages },
    { matcher: ({ request, url }) => request.mode === "navigate" && memeSite(url) && !url.pathname.startsWith("/api/"), handler: autresPages },
  ],
}).addEventListeners();

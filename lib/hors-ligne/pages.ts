/** Partagé entre le service worker (app/sw.ts) et les pages. */
export const PAGES_GARDEES = ["/my-qr", "/scanner"] as const;
export type PageGardee = (typeof PAGES_GARDEES)[number];
export const PAGE_SECOURS = "/offline";

/** Contient un nom et un nombre de repas : effacé à la déconnexion. */
export const CACHE_PAGES = "fadidi-pages";
export const CACHE_SECOURS = "fadidi-secours";

export type MessageServiceWorker = { type: "garder"; page: PageGardee };

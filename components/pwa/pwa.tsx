"use client";

import { useEffect } from "react";
import { ecouterInstallation } from "@/lib/hors-ligne/installation";
import type { MessageServiceWorker, PageGardee } from "@/lib/hors-ligne/pages";

/** Met en route le service worker et retient la proposition d'installation. Ne rend rien. */
export function Pwa() {
  useEffect(() => {
    const arreter = ecouterInstallation();
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker.register("/sw.js").catch(() => console.warn("Mode hors ligne indisponible"));
      } else {
        // Après un essai avec « npm start », l'ancien service worker servirait de vieux fichiers à « npm run dev ».
        void navigator.serviceWorker.getRegistrations().then(async (actifs) => {
          if (actifs.length === 0) return;
          await Promise.all(actifs.map((a) => a.unregister()));
          for (const nom of await caches.keys()) if (nom.startsWith("fadidi-")) await caches.delete(nom);
        });
      }
    }
    return arreter;
  }, []);
  return null;
}

/** Demande au service worker de garder cette page dans le téléphone, pour l'ouvrir sans réseau. */
export function GarderPage({ page }: { page: PageGardee }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const message: MessageServiceWorker = { type: "garder", page };
    void navigator.serviceWorker.ready.then((sw) => sw.active?.postMessage(message));
  }, [page]);
  return null;
}

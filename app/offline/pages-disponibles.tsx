"use client";

import { useEffect, useState } from "react";
import { CACHE_PAGES, PAGES_GARDEES, type PageGardee } from "@/lib/hors-ligne/pages";

/** Propose les pages déjà gardées dans ce téléphone, et revient tout seul quand le réseau est là. */
export function PagesDisponibles({ textes }: { textes: Record<PageGardee | "reessayer", string> }) {
  const [pages, setPages] = useState<PageGardee[]>([]);

  useEffect(() => {
    const revenir = () => window.location.replace("/");
    window.addEventListener("online", revenir);
    if ("caches" in window) {
      void caches
        .open(CACHE_PAGES)
        .then((cache) => Promise.all(PAGES_GARDEES.map(async (p) => ((await cache.match(p)) ? p : null))))
        .then((trouvees) => setPages(trouvees.filter((p) => p !== null)));
    }
    return () => window.removeEventListener("online", revenir);
  }, []);

  // De vrais liens : sans réseau, la navigation rapide de Next.js ne peut pas charger la page suivante.
  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      {pages.map((p) => (
        <a key={p} href={p} className="btn btn-primary btn-lg w-full font-titre">
          {textes[p]}
        </a>
      ))}
      <button type="button" onClick={() => window.location.replace("/")} className="btn btn-ghost w-full">
        {textes.reessayer}
      </button>
    </div>
  );
}

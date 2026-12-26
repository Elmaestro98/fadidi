"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const RYTHME_MS = 4000;
/** Si le signal ne répond pas, on recharge quand même les chiffres de temps en temps. */
const SECOURS_MS = 60_000;

/**
 * Mise à jour automatique, invisible : demande toutes les 4 secondes si les chiffres ont changé, et ne
 * recharge que dans ce cas.
 * `version` est lue juste avant les chiffres affichés : un changement arrivé entre-temps n'est jamais manqué.
 */
export function Actualiser({ version, jour }: { version: number | null; jour: string }) {
  const router = useRouter();
  const affichee = useRef({ version, jour });

  useEffect(() => {
    affichee.current = { version, jour };
  }, [version, jour]);

  useEffect(() => {
    let actif = true;
    let minuterie: ReturnType<typeof setTimeout>;
    let dernierSecours = Date.now();

    function recharger() {
      dernierSecours = Date.now();
      router.refresh();
    }

    async function verifier() {
      clearTimeout(minuterie);
      if (!document.hidden && navigator.onLine) {
        try {
          const reponse = await fetch("/api/dashboard-version", { cache: "no-store", signal: AbortSignal.timeout(8000) });
          if (!actif) return;
          if (!reponse.ok) throw new Error("Signal indisponible");
          const recue = ((await reponse.json()) as { version: number }).version;
          if (!actif) return;
          // Dakar est à l'heure UTC : à minuit, les compteurs du jour repartent de zéro.
          const jourActuel = new Date().toISOString().slice(0, 10);
          if (recue !== affichee.current.version || jourActuel !== affichee.current.jour) {
            // Noté tout de suite : une même version n'est rechargée qu'une fois.
            affichee.current = { version: recue, jour: jourActuel };
            recharger();
          }
        } catch {
          if (actif && Date.now() - dernierSecours > SECOURS_MS) recharger();
        }
      }
      if (!actif) return;
      clearTimeout(minuterie);
      minuterie = setTimeout(verifier, RYTHME_MS);
    }

    // De retour sur l'onglet : vérifier aussitôt.
    const auRetour = () => {
      if (!document.hidden) void verifier();
    };
    minuterie = setTimeout(verifier, RYTHME_MS);
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      actif = false;
      clearTimeout(minuterie);
      document.removeEventListener("visibilitychange", auRetour);
    };
  }, [router]);

  return null;
}

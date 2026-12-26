"use client";

import { useEffect, useRef, useState } from "react";
import { formaterNombre } from "@/lib/format";

const DUREE_MS = 700;

/** Nombre qui défile jusqu'à sa nouvelle valeur quand elle change (nouveau repas, nouveau paiement). */
export function ChiffreAnime({ valeur }: { valeur: number }) {
  const [affiche, setAffiche] = useState(valeur);
  const depart = useRef(valeur);

  useEffect(() => {
    const de = depart.current;
    if (de === valeur) return;
    const duree = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : DUREE_MS;
    const debut = performance.now();
    let image = requestAnimationFrame(function avancer(instant) {
      const part = duree === 0 ? 1 : Math.min(1, Math.max(0, (instant - debut) / duree));
      const actuel = Math.round(de + (valeur - de) * (1 - (1 - part) ** 3));
      depart.current = actuel;
      setAffiche(actuel);
      if (part < 1) image = requestAnimationFrame(avancer);
    });
    return () => cancelAnimationFrame(image);
  }, [valeur]);

  return (
    <span className="tabular-nums">
      <span aria-hidden>{formaterNombre(affiche)}</span>
      <span className="sr-only">{formaterNombre(valeur)}</span>
    </span>
  );
}

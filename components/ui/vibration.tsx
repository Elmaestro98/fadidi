"use client";

import { useEffect } from "react";

/** Fait vibrer le téléphone une fois, à l'affichage. Ne rend rien. Sans effet si l'appareil ne vibre pas. */
export function Vibration({ motif }: { motif: number | number[] }) {
  useEffect(() => {
    if ("vibrate" in navigator) navigator.vibrate(motif);
  }, [motif]);
  return null;
}

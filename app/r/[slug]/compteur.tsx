"use client";

import { useEffect } from "react";
import { compterVisite } from "./actions";

/** Compte la visite une fois la page affichée. Depuis le navigateur : les robots d'aperçu de WhatsApp ne comptent pas. */
export function Compteur({ slug, source }: { slug: string; source: "image" | "lien" }) {
  useEffect(() => {
    void compterVisite(slug, source).catch(() => undefined);
  }, [slug, source]);
  return null;
}

"use client";

import { useState } from "react";
import { Check } from "lucide-react";

type OngletsProps = {
  label: string;
  /** `marque` : texte lu à voix haute, une coche est affichée (plat déjà choisi ce jour-là). */
  onglets: { cle: string; texte: string; marque?: string }[];
  /** Un contenu par onglet, dans le même ordre. */
  children: React.ReactNode[];
};

/** Onglets en pilules qui défilent sur le côté. Tout est déjà dans la page : changer d'onglet n'utilise pas le réseau. */
export function Onglets({ label, onglets, children }: OngletsProps) {
  const [cle, setCle] = useState(onglets[0]?.cle);
  // L'onglet choisi a pu disparaître après une mise à jour de la page.
  const ouvert = onglets.some((o) => o.cle === cle) ? cle : onglets[0]?.cle;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {onglets.length > 1 && (
        <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
          {onglets.map((o) => (
            <button
              key={o.cle}
              type="button"
              aria-pressed={o.cle === ouvert}
              onClick={() => setCle(o.cle)}
              className={`flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 font-titre font-semibold transition-colors ${o.cle === ouvert ? "bg-primary text-primary-content" : "bg-surface"}`}
            >
              {o.texte}
              {o.marque && (
                <>
                  <Check aria-hidden size={16} />
                  <span className="sr-only">{o.marque}</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
      {onglets.map((o, i) => (
        <div key={o.cle} hidden={o.cle !== ouvert} className={o.cle === ouvert ? "animate-apparaitre" : undefined}>
          {children[i]}
        </div>
      ))}
    </div>
  );
}

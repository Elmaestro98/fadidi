"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";

type Props = { titre: string; lien: string; textes: { partager: string; copie: string; impossible: string } };

/** Envoie la page à un ami : menu de partage du téléphone, ou copie du lien sur ordinateur. */
export function Partager({ titre, lien, textes }: Props) {
  const [etat, setEtat] = useState<"copie" | "impossible" | null>(null);
  const partager = async () => {
    try {
      if (navigator.share) await navigator.share({ title: titre, url: lien });
      else {
        await navigator.clipboard.writeText(lien);
        setEtat("copie");
      }
    } catch (erreur) {
      // Fermer le menu de partage n'est pas une erreur.
      if (!(erreur instanceof DOMException && erreur.name === "AbortError")) setEtat("impossible");
    }
  };
  return (
    <Bouton variante="discret" onClick={() => void partager()}>
      {etat === "copie" ? <Check aria-hidden size={20} /> : <Share2 aria-hidden size={20} />}
      <span aria-live="polite">{etat ? textes[etat] : textes.partager}</span>
    </Bouton>
  );
}

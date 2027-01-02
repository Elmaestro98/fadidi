"use client";

import { useState, useTransition } from "react";
import { CircleCheck } from "lucide-react";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { recevoirLien } from "./actions";

type Textes = { telephone: string; demander: string; numero: string; reseau: string; faite: string; faiteAide: string };

/** Le client donne son numéro ; la réponse est la même, qu'il soit connu ou non. */
export function FormulaireLien({ textes }: { textes: Textes }) {
  const [etat, setEtat] = useState<"saisie" | "numero" | "reseau" | "envoyee">("saisie");
  const [enCours, demarrer] = useTransition();
  if (etat === "envoyee") {
    return (
      <div role="status" className="flex flex-col items-center gap-3 text-center">
        <CircleCheck aria-hidden size={56} />
        <p className="font-titre text-sous-titre font-semibold">{textes.faite}</p>
        <p>{textes.faiteAide}</p>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="flex w-full flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const telephone = new FormData(e.currentTarget).get("telephone");
        demarrer(async () => setEtat(await recevoirLien(telephone).catch(() => "reseau" as const)));
      }}
    >
      <Champ nom="telephone" label={textes.telephone} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} erreur={etat === "saisie" ? undefined : textes[etat]} required />
      <Bouton type="submit" taille="grand" pleineLargeur chargement={enCours}>
        {textes.demander}
      </Bouton>
    </form>
  );
}

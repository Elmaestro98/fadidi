"use client";

import { startTransition, useActionState } from "react";
import { useTranslations } from "next-intl";
import type { Limites } from "@/lib/menu/choix";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { sauverLimites, type EtatMenu } from "./actions";

/** Heure limite, le jour même, pour choisir ou changer de plat. */
export function FormulaireLimites({ limites }: { limites: Limites }) {
  const t = useTranslations("menu.limites");
  const [etat, envoyer, enCours] = useActionState<EtatMenu, FormData>(sauverLimites, null);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
      <div className="grid grid-cols-2 gap-3">
        <Champ id="limite-midi" nom="MIDI" type="time" label={t("midi")} defaultValue={limites.MIDI} />
        <Champ id="limite-soir" nom="SOIR" type="time" label={t("soir")} defaultValue={limites.SOIR} />
      </div>
      <Bouton type="submit" variante="discret" chargement={enCours} className="self-start">
        {t("enregistrer")}
      </Bouton>
    </form>
  );
}

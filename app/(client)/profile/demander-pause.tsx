"use client";

import { useState, useTransition } from "react";
import { CirclePause, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormulairePause } from "@/components/pause/formulaire-pause";
import { Bouton } from "@/components/ui/bouton";
import { Fenetre } from "@/components/ui/fenetre";
import { envoyerDemandePause, retirerDemandePause } from "./pause";

type Props = { restaurantId: string; aujourdhui: string; restaurant: string; /** Dernière demande, dates déjà mises en forme. */ demande: { debut: string; fin: string; refusee: boolean } | null };

/** « Demander une pause », pour tous les abonnements en cours dans ce restaurant. Le gérant accepte ou refuse (F-10). */
export function DemanderPause({ restaurantId, aujourdhui, restaurant, demande }: Props) {
  const t = useTranslations("demandePause");
  const [ouverte, setOuverte] = useState(false);
  const [enCours, demarrer] = useTransition();
  const attente = demande !== null && !demande.refusee;
  return (
    <div className="flex flex-col items-start gap-3">
      {demande && (
        <div>
          <p className="font-semibold">{t(attente ? "attente" : "refusee")}</p>
          <p className="text-petit text-texte-doux">{t(attente ? "attenteAide" : "refuseeAide", { debut: demande.debut, fin: demande.fin, restaurant })}</p>
        </div>
      )}
      {attente ? (
        <Bouton variante="discret" chargement={enCours} onClick={() => demarrer(() => retirerDemandePause(restaurantId).catch(() => undefined))}>
          <Undo2 aria-hidden size={20} />
          {t("retirer")}
        </Bouton>
      ) : (
        <Bouton variante="discret" onClick={() => setOuverte(true)}>
          <CirclePause aria-hidden size={20} />
          {t(demande ? "redemander" : "ouvrir")}
        </Bouton>
      )}
      {ouverte && (
        <Fenetre titre={t("ouvrir")} onFermer={() => setOuverte(false)}>
          <FormulairePause cible={restaurantId} aujourdhui={aujourdhui} aide={t("formulaireAide", { restaurant })} confirmer={t("envoyer")} envoyer={envoyerDemandePause} onFermer={() => setOuverte(false)} />
        </Fenetre>
      )}
    </div>
  );
}

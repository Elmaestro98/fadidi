"use client";

import { useState, useTransition } from "react";
import { CirclePause, CirclePlay, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormulairePause } from "@/components/pause/formulaire-pause";
import { Bouton } from "@/components/ui/bouton";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import type { EtatPause } from "@/lib/abonnements/pause-regles";
import { creerPause, finirPause } from "../pause";

/** « Mettre en pause » : dates et motif ; la date de fin recule d'autant (F-10). */
export function MettreEnPause({ abonnementId, formule, aujourdhui }: { abonnementId: string; formule: string; /** « 2027-01-02 ». */ aujourdhui: string }) {
  const t = useTranslations("pause");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)} className="self-start">
        <CirclePause aria-hidden size={20} />
        {t("ouvrir")}
      </Bouton>
      {ouverte && (
        <Fenetre titre={t("titre", { formule })} onFermer={() => setOuverte(false)}>
          <FormulairePause cible={abonnementId} aujourdhui={aujourdhui} aide={t("aide")} confirmer={t("confirmer")} envoyer={creerPause} onFermer={() => setOuverte(false)} />
        </Fenetre>
      )}
    </>
  );
}

/** Arrêter la pause en cours, ou annuler une pause à venir ou tout juste finie. */
export function FinirPause({ pauseId, action }: { pauseId: string; action: "reprendre" | "annuler" }) {
  const t = useTranslations("pause");
  const [ouverte, setOuverte] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const Icone = action === "reprendre" ? CirclePlay : Undo2;
  const confirmer = () =>
    demarrer(async () => {
      const resultat = await finirPause(pauseId, action).catch((): EtatPause => ({ ok: false, message: t("erreurs.reseau") }));
      if (resultat.ok) setOuverte(false);
      else setMessage(resultat.message ?? null);
    });
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)}>
        <Icone aria-hidden size={20} />
        {t(`${action}.ouvrir`)}
      </Bouton>
      {ouverte && (
        <Fenetre titre={t(`${action}.titre`)} onFermer={() => setOuverte(false)}>
          {message && <Message ton="erreur">{message}</Message>}
          <p>{t(`${action}.aide`)}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Bouton variante="discret" onClick={() => setOuverte(false)}>
              {t("fermer")}
            </Bouton>
            <Bouton chargement={enCours} onClick={confirmer}>
              {t(`${action}.confirmer`)}
            </Bouton>
          </div>
        </Fenetre>
      )}
    </>
  );
}

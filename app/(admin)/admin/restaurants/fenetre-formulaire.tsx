"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import type { EtatAdmin } from "./actions";

type FormulaireProps = { titre: string; bouton: string; danger?: boolean; envoyer: (donnees: FormData) => Promise<EtatAdmin>; onFermer: () => void; children: (etat: EtatAdmin) => React.ReactNode };

/** Fenêtre avec un petit formulaire : garde la saisie après un refus, se ferme après une réussite. */
export function FenetreFormulaire({ titre, bouton, danger = false, envoyer, onFermer, children }: FormulaireProps) {
  const t = useTranslations("admin");
  const [etat, setEtat] = useState<EtatAdmin>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <Fenetre titre={titre} onFermer={onFermer}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          demarrer(async () => {
            const resultat = await envoyer(donnees).catch((): EtatAdmin => ({ message: t("erreurs.reseau") }));
            if (resultat?.ok) onFermer();
            else setEtat(resultat);
          });
        }}
      >
        {etat?.message && <Message ton="erreur">{etat.message}</Message>}
        {children(etat)}
        <div className="flex flex-wrap justify-end gap-2">
          <Bouton variante="discret" onClick={onFermer}>
            {t("fermer")}
          </Bouton>
          <Bouton type="submit" variante={danger ? "danger" : "principal"} chargement={enCours}>
            {bouton}
          </Bouton>
        </div>
      </form>
    </Fenetre>
  );
}

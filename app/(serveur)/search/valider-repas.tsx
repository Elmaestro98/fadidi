"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { envoyerScan, type Resultat } from "../envoyer-scan";
import { ResultatPleinEcran } from "../resultat-plein-ecran";

/** « Valider 1 repas », puis « Confirmer » : deux touches, pour ne pas se tromper de client (F-25). */
export function ValiderRepas({ clientId, nom, cle }: { clientId: string; nom: string; cle: string }) {
  const t = useTranslations("rechercheServeur");
  const router = useRouter();
  const [aConfirmer, setAConfirmer] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [resultat, setResultat] = useState<Resultat | null>(null);

  async function confirmer() {
    setEnCours(true);
    // Après une panne de réseau, la même clé repart : le repas ne peut pas être compté deux fois.
    setResultat(await envoyerScan({ clientId, cle }));
    setEnCours(false);
    setAConfirmer(false);
  }

  return (
    <>
      <Bouton
        variante={aConfirmer ? "secondaire" : "principal"}
        chargement={enCours}
        aria-label={t(aConfirmer ? "confirmerDe" : "validerPour", { nom })}
        onClick={() => (aConfirmer ? void confirmer() : setAConfirmer(true))}
        onBlur={() => !enCours && setAConfirmer(false)}
        className="shrink-0"
      >
        {t(aConfirmer ? "confirmer" : "valider")}
      </Bouton>
      {resultat && (
        <ResultatPleinEcran
          resultat={resultat}
          suivant={t("retourListe")}
          onSuivant={() => {
            setResultat(null);
            // Compteurs à jour et nouvelle clé pour le prochain repas.
            router.refresh();
          }}
        />
      )}
    </>
  );
}

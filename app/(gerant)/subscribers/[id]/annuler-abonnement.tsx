"use client";

import { useState, useTransition } from "react";
import { Ban } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { Selection } from "@/components/ui/selection";
import { annuler, type EtatAnnulation } from "../annulation";

type Props = {
  abonnementId: string;
  formule: string;
  /** Montants déjà mis en forme ; `paye` vaut null si le client n'a rien payé : rien à rendre. */
  paye: string | null;
  /** Valeur des repas non pris, pour aider le gérant ; null pour un abonnement illimité. */
  valeur: { repas: number; montant: string } | null;
};

/** « Annuler cet abonnement » : motif obligatoire, remboursement facultatif (cahier 5.2). */
export function AnnulerAbonnement(props: Props) {
  const t = useTranslations("annulation");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)} className="self-start">
        <Ban aria-hidden size={20} />
        {t("ouvrir")}
      </Bouton>
      {ouverte && <FenetreAnnulation {...props} onFermer={() => setOuverte(false)} />}
    </>
  );
}

function FenetreAnnulation({ abonnementId, formule, paye, valeur, onFermer }: Props & { onFermer: () => void }) {
  const t = useTranslations("annulation");
  const [etat, setEtat] = useState<EtatAnnulation | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <Fenetre titre={t("titre", { formule })} onFermer={onFermer}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          demarrer(async () => {
            const resultat = await annuler(abonnementId, donnees).catch((): EtatAnnulation => ({ ok: false, message: t("erreurs.reseau") }));
            if (resultat.ok) onFermer();
            else setEtat(resultat);
          });
        }}
      >
        {etat?.message && <Message ton="erreur">{etat.message}</Message>}
        <p>{t("aide")}</p>
        <Champ id={`annulation-motif-${abonnementId}`} nom="motif" label={t("motif")} aide={t("motifAide")} erreur={etat?.erreurs?.motif} maxLength={200} autoComplete="off" />
        {paye && (
          <>
            <Champ
              id={`annulation-montant-${abonnementId}`}
              nom="montant"
              inputMode="numeric"
              label={t("montant")}
              aide={[t("montantAide", { paye }), valeur && t("valeur", { n: valeur.repas, montant: valeur.montant })].filter(Boolean).join(" ")}
              erreur={etat?.erreurs?.montant}
              maxLength={12}
              autoComplete="off"
            />
            <Selection
              id={`annulation-moyen-${abonnementId}`}
              nom="moyen"
              label={t("moyen")}
              defaultValue="ESPECES"
              options={(["ESPECES", "WAVE", "ORANGE_MONEY"] as const).map((m) => ({ valeur: m, texte: t(`moyens.${m}`) }))}
            />
            <Message>{t("pasDEnvoi")}</Message>
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Bouton variante="discret" onClick={onFermer}>
            {t("garder")}
          </Bouton>
          <Bouton type="submit" variante="danger" chargement={enCours}>
            {t("confirmer")}
          </Bouton>
        </div>
      </form>
    </Fenetre>
  );
}

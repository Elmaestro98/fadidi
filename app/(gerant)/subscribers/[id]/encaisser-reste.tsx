"use client";

import { useState, useTransition } from "react";
import { HandCoins } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { Selection } from "@/components/ui/selection";
import { encaisser, type EtatVersement } from "../encaissement";

type Props = { cle: string; abonnementId: string; formule: string; reste: number; /** Reste, déjà mis en forme. */ resteAffiche: string };

/** « Encaisser le reste » : en une ou plusieurs fois. */
export function EncaisserReste(props: Props) {
  const t = useTranslations("encaissement");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton onClick={() => setOuverte(true)} className="self-start">
        <HandCoins aria-hidden size={20} />
        {t("ouvrir")}
      </Bouton>
      {ouverte && <FenetreVersement {...props} onFermer={() => setOuverte(false)} />}
    </>
  );
}

function FenetreVersement({ cle: cleRecue, abonnementId, formule, reste, resteAffiche, onFermer }: Props & { onFermer: () => void }) {
  const t = useTranslations("encaissement");
  // Gardée tant que la fenêtre est ouverte : réessayer après une coupure ne note pas deux fois le versement.
  const [cle] = useState(cleRecue);
  const [moyen, setMoyen] = useState("ESPECES");
  const [etat, setEtat] = useState<EtatVersement | null>(null);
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
            const resultat = await encaisser(cle, abonnementId, donnees).catch((): EtatVersement => ({ ok: false, message: t("erreurs.reseau") }));
            if (resultat.ok) onFermer();
            else setEtat(resultat);
          });
        }}
      >
        {etat?.message && <Message ton="erreur">{etat.message}</Message>}
        <p>{t("aide", { reste: resteAffiche })}</p>
        <Champ id={`versement-montant-${abonnementId}`} nom="montant" label={t("montant")} inputMode="numeric" defaultValue={reste} erreur={etat?.erreurs?.montant} maxLength={10} autoComplete="off" required />
        <Selection
          id={`versement-moyen-${abonnementId}`}
          nom="moyen"
          label={t("moyen")}
          value={moyen}
          onChange={(e) => setMoyen(e.target.value)}
          options={(["ESPECES", "WAVE", "ORANGE_MONEY"] as const).map((m) => ({ valeur: m, texte: t(`moyens.${m}`) }))}
        />
        {moyen !== "ESPECES" && <Champ id={`versement-reference-${abonnementId}`} nom="reference" label={t("reference")} erreur={etat?.erreurs?.reference} maxLength={80} autoComplete="off" />}
        <Bouton type="submit" chargement={enCours} className="self-end">
          {t("enregistrer")}
        </Bouton>
      </form>
    </Fenetre>
  );
}

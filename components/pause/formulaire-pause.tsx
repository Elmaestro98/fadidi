"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { Selection } from "@/components/ui/selection";
import type { EtatPause } from "@/lib/abonnements/pause-regles";

type Props = {
  /** Abonnement à mettre en pause (gérant), ou restaurant à qui la demander (client). */
  cible: string;
  /** « 2027-01-02 ». */
  aujourdhui: string;
  aide: string;
  confirmer: string;
  envoyer: (cible: string, donnees: FormData) => Promise<EtatPause>;
  onFermer: () => void;
};

/** Dates et motif d'une pause : posée par le gérant, ou demandée par le client (F-10). À placer dans une Fenetre. */
export function FormulairePause({ cible, aujourdhui, aide, confirmer, envoyer, onFermer }: Props) {
  const t = useTranslations("pause");
  const [etat, setEtat] = useState<EtatPause | null>(null);
  const [debut, setDebut] = useState(aujourdhui);
  const [fin, setFin] = useState("");
  const [enCours, demarrer] = useTransition();
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        demarrer(async () => {
          const resultat = await envoyer(cible, donnees).catch((): EtatPause => ({ ok: false, message: t("erreurs.reseau") }));
          if (resultat.ok) onFermer();
          else setEtat(resultat);
        });
      }}
    >
      {etat?.message && <Message ton="erreur">{etat.message}</Message>}
      <p>{aide}</p>
      <div className="grid gap-4 min-[26rem]:grid-cols-2">
        <Champ id={`pause-debut-${cible}`} nom="dateDebut" type="date" label={t("debut")} value={debut} onChange={(e) => setDebut(e.target.value)} erreur={etat?.erreurs?.dateDebut} />
        <Champ id={`pause-fin-${cible}`} nom="dateFin" type="date" label={t("fin")} aide={t("finAide")} min={debut} value={fin} onChange={(e) => setFin(e.target.value)} erreur={etat?.erreurs?.dateFin} />
      </div>
      <Selection id={`pause-motif-${cible}`} nom="motif" label={t("motif")} defaultValue="VOYAGE" options={(["VOYAGE", "MALADIE", "AUTRE"] as const).map((m) => ({ valeur: m, texte: t(`motifs.${m}`) }))} />
      <div className="flex flex-wrap justify-end gap-2">
        <Bouton variante="discret" onClick={onFermer}>
          {t("fermer")}
        </Bouton>
        <Bouton type="submit" chargement={enCours}>
          {confirmer}
        </Bouton>
      </div>
    </form>
  );
}

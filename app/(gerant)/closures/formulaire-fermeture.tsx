"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { Selection } from "@/components/ui/selection";
import { apercuFermeture, enregistrerFermeture, type EtatFermeture } from "./actions";

type Valeurs = { dateDebut: string; dateFin: string; portee: "JOURNEE" | "MIDI" | "SOIR"; motif: string; precision: string };

const PORTEES = ["JOURNEE", "MIDI", "SOIR"] as const;
const MOTIFS = ["FETE_RELIGIEUSE", "FETE_NATIONALE", "TRAVAUX", "COUPURE", "EVENEMENT_FAMILIAL", "AUTRE"] as const;

/** Déclarer ou modifier une fermeture, avec le nombre d'abonnements prolongés avant de valider (F-51). */
export function FormulaireFermeture({ id, feteId, nomFete, valeurs }: { id: string | null; feteId: string | null; nomFete?: string; valeurs: Valeurs }) {
  const t = useTranslations("fermetures");
  const [etat, envoyer, enCours] = useActionState<EtatFermeture, FormData>(enregistrerFermeture.bind(null, id, feteId), null);
  const [debut, setDebut] = useState(valeurs.dateDebut);
  const [fin, setFin] = useState(valeurs.dateFin);
  const [portee, setPortee] = useState(valeurs.portee);
  const [apercu, setApercu] = useState<number | null>(null);
  const formulaire = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let actif = true;
    // Petite attente : on ne demande le calcul qu'une fois la saisie posée.
    const minuterie = setTimeout(async () => {
      if (!formulaire.current) return;
      const n = await apercuFermeture(id, new FormData(formulaire.current)).catch(() => null);
      if (actif) setApercu(n);
    }, 400);
    return () => {
      actif = false;
      clearTimeout(minuterie);
    };
  }, [id, debut, fin, portee]);

  const modifier = (changer: () => void) => {
    setApercu(null);
    changer();
  };

  return (
    <form
      ref={formulaire}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      {etat?.message && <Message ton="erreur">{etat.message}</Message>}
      <div className="grid gap-4 min-[26rem]:grid-cols-2">
        <Champ
          nom="dateDebut"
          type="date"
          label={t("champs.debut")}
          value={debut}
          onChange={(e) =>
            modifier(() => {
              const v = e.target.value;
              setDebut(v);
              if (v > fin) setFin(v);
            })
          }
          erreur={etat?.erreurs?.dateDebut}
        />
        <Champ nom="dateFin" type="date" label={t("champs.fin")} min={debut} value={fin} onChange={(e) => modifier(() => setFin(e.target.value))} erreur={etat?.erreurs?.dateFin} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-petit font-semibold">{t("champs.portee")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {PORTEES.map((p) => (
            <label
              key={p}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-field border border-texte-doux font-titre font-semibold has-checked:border-base-content has-checked:bg-base-content has-checked:text-base-100 has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
            >
              <input type="radio" name="portee" value={p} checked={p === portee} onChange={() => modifier(() => setPortee(p))} className="sr-only" />
              {t(`portees.${p}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <Selection nom="motif" label={t("champs.motif")} defaultValue={valeurs.motif} options={MOTIFS.map((m) => ({ valeur: m, texte: t(`motifs.${m}`) }))} />
      {nomFete ? (
        <p className="font-semibold">{nomFete}</p>
      ) : (
        <Champ nom="precision" label={t("champs.precision")} aide={t("champs.precisionAide")} defaultValue={valeurs.precision} erreur={etat?.erreurs?.precision} maxLength={80} autoComplete="off" />
      )}
      <p role="status" className="min-h-6">
        {apercu === null ? "" : t(id ? "apercuModification" : "apercu", { n: apercu })}
      </p>
      <Bouton type="submit" pleineLargeur chargement={enCours}>
        {t(id ? "enregistrer" : "fermer")}
      </Bouton>
    </form>
  );
}

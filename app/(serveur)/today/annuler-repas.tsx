"use client";

import { startTransition, useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { MOTIFS_ANNULATION } from "@/lib/scan/motifs";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { annuler, type EtatAnnulation } from "./actions";

/** Annulation d'un repas, repliée par défaut (F-24). */
export function AnnulerRepas({ repasId }: { repasId: string }) {
  const t = useTranslations("repasServis");
  const [motif, setMotif] = useState("");
  const [etat, envoyer, enCours] = useActionState<EtatAnnulation, FormData>(annuler.bind(null, repasId), null);
  return (
    <details>
      <summary className="btn btn-ghost list-none">{t("annuler")}</summary>
      <form
        noValidate
        className="mt-2 flex flex-col gap-3 rounded-box bg-base-100 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          startTransition(() => envoyer(donnees));
        }}
      >
        {etat && <Message ton="erreur">{etat.message}</Message>}
        <fieldset>
          <legend className="text-petit font-semibold">{t("pourquoi")}</legend>
          {MOTIFS_ANNULATION.map((m) => (
            <label key={m} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="motif" value={m} checked={motif === m} onChange={() => setMotif(m)} className="radio radio-primary" />
              {t(`motifs.${m}`)}
            </label>
          ))}
        </fieldset>
        {motif === "autre" && <Champ nom="precision" id={`precision-${repasId}`} label={t("precision")} maxLength={120} autoComplete="off" />}
        <Bouton type="submit" variante="danger" chargement={enCours}>
          {t("confirmer")}
        </Bouton>
      </form>
    </details>
  );
}

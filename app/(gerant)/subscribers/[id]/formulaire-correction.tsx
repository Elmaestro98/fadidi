"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { enregistrerCorrection, type EtatCorrection } from "../actions";

/** Correction d'un compteur de repas, repliée par défaut (F-45). */
export function FormulaireCorrection({ abonnementId, cle }: { abonnementId: string; cle: string }) {
  const t = useTranslations("correction");
  // La clé change à chaque affichage de la page : elle est renouvelée après une correction réussie.
  const [etat, envoyer, enCours] = useActionState<EtatCorrection, FormData>(enregistrerCorrection.bind(null, abonnementId, cle), null);
  const formulaire = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (etat?.succes) formulaire.current?.reset();
  }, [etat]);

  return (
    <details>
      <summary className="btn btn-ghost list-none">{t("ouvrir")}</summary>
      <form
        ref={formulaire}
        noValidate
        className="mt-3 flex flex-col gap-4 rounded-box bg-base-100 p-4"
        onSubmit={(e) => {
          // Envoi à la main pour garder la saisie après une erreur.
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          startTransition(() => envoyer(donnees));
        }}
      >
        {etat?.message && <Message ton="erreur">{etat.message}</Message>}
        {etat?.succes && <Message ton="succes">{etat.succes}</Message>}
        <fieldset>
          <legend className="mb-1.5 text-petit font-semibold">{t("sens")}</legend>
          <div className="flex flex-wrap gap-x-6">
            {(["rendre", "retirer"] as const).map((sens) => (
              <label key={sens} className="flex min-h-11 cursor-pointer items-center gap-2">
                <input type="radio" name="sens" value={sens} defaultChecked={sens === "rendre"} className="radio radio-primary" />
                {t(sens)}
              </label>
            ))}
          </div>
        </fieldset>
        <Champ nom="nombre" id={`nombre-${abonnementId}`} label={t("nombre")} inputMode="numeric" defaultValue="1" erreur={etat?.erreurs?.nombre} maxLength={3} autoComplete="off" />
        <Champ nom="motif" id={`motif-${abonnementId}`} label={t("motif")} aide={t("motifAide")} erreur={etat?.erreurs?.motif} maxLength={200} autoComplete="off" />
        <p className="text-petit text-texte-doux">{t("aide")}</p>
        <Bouton type="submit" chargement={enCours} className="self-start">
          {t("enregistrer")}
        </Bouton>
      </form>
    </details>
  );
}

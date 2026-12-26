"use client";

import { startTransition, useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { ajouterPersonne, type EtatPersonnel } from "./actions";

const ROLES = ["SERVEUR", "CUISINE"] as const;

/** Ajouter un serveur ou un compte de cuisine (F-46). */
export function FormulairePersonne() {
  const t = useTranslations("personnel");
  const [etat, envoyer, enCours] = useActionState<EtatPersonnel, FormData>(ajouterPersonne, null);
  const [role, setRole] = useState<(typeof ROLES)[number]>("SERVEUR");

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      {etat?.message && <Message ton="erreur">{etat.message}</Message>}
      <fieldset>
        <legend className="mb-1.5 text-petit font-semibold">{t("role")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {ROLES.map((r) => (
            <label
              key={r}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-field border border-texte-doux font-titre font-semibold has-checked:border-base-content has-checked:bg-base-content has-checked:text-base-100 has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
            >
              <input type="radio" name="role" value={r} checked={r === role} onChange={() => setRole(r)} className="sr-only" />
              {t(`roles.${r}`)}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-petit">{t(`rolesAide.${role}`)}</p>
      </fieldset>
      <Champ nom="nom" label={t(role === "CUISINE" ? "nomCuisine" : "nom")} erreur={etat?.erreurs?.nom} maxLength={80} autoComplete="off" />
      <Champ nom="telephone" type="tel" inputMode="tel" label={t(role === "CUISINE" ? "telephoneFacultatif" : "telephone")} erreur={etat?.erreurs?.telephone} autoComplete="off" />
      {etat?.confirmation && (
        <div className="flex flex-col gap-2 rounded-box bg-base-200 p-4">
          <p>{etat.confirmation.message}</p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
            <input key={etat.confirmation.telephone} type="checkbox" name="numeroConfirme" value={etat.confirmation.telephone} className="checkbox" />
            {t("confirmation.case")}
          </label>
        </div>
      )}
      <Bouton type="submit" pleineLargeur chargement={enCours}>
        {t("enregistrer")}
      </Bouton>
    </form>
  );
}

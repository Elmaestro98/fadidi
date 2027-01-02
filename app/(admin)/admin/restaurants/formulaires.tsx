"use client";

import { startTransition, useActionState } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { ajouterUnGerant, creer, type EtatAdmin } from "./actions";

export type Offre = { valeur: string; nom: string; detail: string };

function useEnvoi(action: (etat: EtatAdmin, donnees: FormData) => Promise<EtatAdmin>) {
  const [etat, envoyer, enCours] = useActionState<EtatAdmin, FormData>(action, null);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const donnees = new FormData(e.currentTarget);
    startTransition(() => envoyer(donnees));
  };
  return { etat, enCours, onSubmit };
}

function ChampsGerant({ etat }: { etat: EtatAdmin }) {
  const t = useTranslations("admin");
  return (
    <>
      <Champ nom="nomGerant" label={t("nomGerant")} erreur={etat?.erreurs?.nomGerant} maxLength={80} autoComplete="off" />
      <Champ nom="email" type="email" label={t("email")} aide={t("emailAide")} erreur={etat?.erreurs?.email} maxLength={200} autoComplete="off" />
    </>
  );
}

/** Nouveau restaurant, avec son gérant et son offre (F-60, F-61). */
export function FormulaireRestaurant({ offres }: { offres: Offre[] }) {
  const t = useTranslations("admin");
  const { etat, enCours, onSubmit } = useEnvoi(creer);
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {etat?.message && <Message ton="erreur">{etat.message}</Message>}
      <Champ nom="nom" label={t("nom")} erreur={etat?.erreurs?.nom} maxLength={80} autoComplete="off" />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-petit font-semibold">{t("offre")}</legend>
        {offres.map((o, i) => (
          <label
            key={o.valeur}
            className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-field border border-texte-doux px-4 py-2 has-checked:border-base-content has-checked:bg-base-content has-checked:text-base-100 has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
          >
            <input type="radio" name="offre" value={o.valeur} defaultChecked={i === 0} className="sr-only" />
            <span className="font-titre font-semibold">{o.nom}</span>
            <span className="text-right text-petit">{o.detail}</span>
          </label>
        ))}
      </fieldset>
      <ChampsGerant etat={etat} />
      <Bouton type="submit" pleineLargeur chargement={enCours}>
        {t("creer")}
      </Bouton>
    </form>
  );
}

export function FormulaireGerant({ restaurantId }: { restaurantId: string }) {
  const t = useTranslations("admin");
  const { etat, enCours, onSubmit } = useEnvoi(ajouterUnGerant.bind(null, restaurantId));
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {etat?.message && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
      <ChampsGerant etat={etat} />
      <Bouton type="submit" className="self-start" chargement={enCours}>
        {t("ajouterGerant")}
      </Bouton>
    </form>
  );
}

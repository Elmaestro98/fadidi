"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { enregistrerFormule, type EtatFormulaire } from "./actions";

export type ValeursFormule = {
  nom: string;
  type: "NOMBRE_REPAS" | "DUREE";
  prixFcfa: number | null;
  nombreRepas: number | null;
  dureeJours: number;
  maxParJour: number;
  creneaux: ("MIDI" | "SOIR")[];
};

export const VALEURS_PAR_DEFAUT: ValeursFormule = {
  nom: "",
  type: "NOMBRE_REPAS",
  prixFcfa: null,
  nombreRepas: 20,
  dureeJours: 60,
  maxParJour: 1,
  creneaux: ["MIDI"],
};

/** Formulaire de création ou de modification d'une formule (F-41). */
export function FormulaireFormule({ id, valeurs }: { id: string | null; valeurs: ValeursFormule }) {
  const t = useTranslations("formules");
  const [etat, envoyer, enCours] = useActionState<EtatFormulaire, FormData>(enregistrerFormule.bind(null, id), null);
  const [type, setType] = useState(valeurs.type);
  const erreur = (champ: string) => etat?.erreurs?.[champ];
  // Après une erreur, on réaffiche ce que le gérant avait tapé.
  const s = etat?.saisie;
  const v = {
    nom: s?.nom ?? valeurs.nom,
    prixFcfa: s?.prixFcfa ?? valeurs.prixFcfa ?? "",
    nombreRepas: s?.nombreRepas ?? valeurs.nombreRepas ?? "",
    dureeJours: s?.dureeJours ?? valeurs.dureeJours,
    maxParJour: s?.maxParJour ?? valeurs.maxParJour,
    creneaux: s?.creneaux ?? valeurs.creneaux,
  };

  return (
    <form key={JSON.stringify(s ?? null)} action={envoyer} className="flex max-w-xl flex-col gap-5" noValidate>
      {etat?.message && <Message ton="erreur">{etat.message}</Message>}

      <Carte className="flex flex-col gap-5">
        <Champ nom="nom" label={t("champs.nom")} aide={t("champs.nomAide")} defaultValue={v.nom} erreur={erreur("nom")} required maxLength={60} />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-petit font-semibold">{t("champs.type")}</legend>
          <div className="grid gap-2 bureau:grid-cols-2">
            {(["NOMBRE_REPAS", "DUREE"] as const).map((valeur) => (
              <label
                key={valeur}
                className={`flex min-h-12 cursor-pointer flex-col gap-0.5 rounded-field border p-3 ${type === valeur ? "border-primary bg-base-200" : "border-ligne"}`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <input type="radio" name="type" value={valeur} checked={type === valeur} onChange={() => setType(valeur)} className="radio radio-primary radio-sm" />
                  {t(`types.${valeur}`)}
                </span>
                <span className="text-petit text-texte-doux">{t(`typesAide.${valeur}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 bureau:grid-cols-2">
          <Champ nom="prixFcfa" label={t("champs.prix")} inputMode="numeric" defaultValue={v.prixFcfa} erreur={erreur("prixFcfa")} required />
          {type === "NOMBRE_REPAS" && (
            <Champ nom="nombreRepas" label={t("champs.nombreRepas")} inputMode="numeric" defaultValue={v.nombreRepas} erreur={erreur("nombreRepas")} required />
          )}
          <Champ nom="dureeJours" label={t("champs.duree")} aide={t("champs.dureeAide")} inputMode="numeric" defaultValue={v.dureeJours} erreur={erreur("dureeJours")} required />
          <Champ nom="maxParJour" label={t("champs.maxParJour")} aide={t("champs.maxParJourAide")} inputMode="numeric" defaultValue={v.maxParJour} erreur={erreur("maxParJour")} required />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-petit font-semibold">{t("champs.creneaux")}</legend>
          <div className="flex flex-wrap gap-4">
            {(["MIDI", "SOIR"] as const).map((creneau) => (
              <label key={creneau} className="flex min-h-11 cursor-pointer items-center gap-2">
                <input type="checkbox" name="creneaux" value={creneau} defaultChecked={(v.creneaux as string[]).includes(creneau)} className="checkbox checkbox-primary" />
                {t(`creneaux.${creneau}`)}
              </label>
            ))}
          </div>
          {erreur("creneaux") && (
            <p className="self-start rounded-field bg-error px-2.5 py-1 text-petit font-semibold text-error-content">{erreur("creneaux")}</p>
          )}
        </fieldset>
      </Carte>

      <div className="flex flex-wrap gap-2">
        <Bouton type="submit" chargement={enCours}>
          {t("enregistrer")}
        </Bouton>
        <Bouton href="/plans" variante="discret">
          {t("annuler")}
        </Bouton>
      </div>
    </form>
  );
}

"use client";

import { startTransition, useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { enregistrerProfil, type EtatProfil } from "./actions";

type Service = { debut: string; fin: string; jours: number[] };
type Valeurs = {
  nom: string;
  adresse: string;
  whatsapp: string;
  /** `servi` : le restaurant sert ce repas ; sinon les heures ne sont qu'une proposition. */
  services: Record<"MIDI" | "SOIR", Service & { servi: boolean }>;
  couleurs: { principale: string; secondaire: string };
};

const JOURS = ["1", "2", "3", "4", "5", "6", "7"] as const;

/** Un service (midi ou soir) : servi ou non, heures, jours. */
function ChampsService({ creneau, valeurs, erreur }: { creneau: "MIDI" | "SOIR"; valeurs: Valeurs["services"]["MIDI"]; erreur?: string }) {
  const t = useTranslations("reglages");
  const [servi, setServi] = useState(valeurs.servi);
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1 font-titre text-sous-titre font-semibold">{t(`services.${creneau}`)}</legend>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" name={`${creneau}-servi`} checked={servi} onChange={(e) => setServi(e.target.checked)} className="toggle" />
        {t("servi")}
      </label>
      {/* Masqué, pas retiré : les heures saisies sont encore là si le gérant recoche. */}
      <div hidden={!servi} className={servi ? "flex flex-col gap-3" : undefined}>
        <div className="grid grid-cols-2 gap-3">
          <Champ nom={`${creneau}-debut`} type="time" label={t("debut")} defaultValue={valeurs.debut} />
          <Champ nom={`${creneau}-fin`} type="time" label={t("fin")} defaultValue={valeurs.fin} />
        </div>
        <div role="group" aria-label={t("jours")} className="flex flex-wrap gap-1.5">
          {JOURS.map((j) => (
            <label
              key={j}
              className="flex size-12 cursor-pointer items-center justify-center rounded-field border border-texte-doux text-petit font-semibold has-checked:border-base-content has-checked:bg-base-content has-checked:text-base-100 has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
            >
              <input type="checkbox" name={`${creneau}-jours`} value={j} defaultChecked={valeurs.jours.includes(Number(j))} className="sr-only" />
              {t(`joursCourts.${j}`)}
            </label>
          ))}
        </div>
      </div>
      {erreur && <Message ton="erreur">{erreur}</Message>}
    </fieldset>
  );
}

/** Profil du restaurant : nom, adresse, horaires, couleurs (F-47). */
export function FormulaireProfil({ valeurs, horairesEnregistres }: { valeurs: Valeurs; horairesEnregistres: boolean }) {
  const t = useTranslations("reglages");
  const [etat, envoyer, enCours] = useActionState<EtatProfil, FormData>(enregistrerProfil, null);
  const [couleurs, setCouleurs] = useState(valeurs.couleurs);

  return (
    <form
      noValidate
      className="flex max-w-4xl flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      <Carte grande as="section" className="flex flex-col gap-4">
        <h2 className="text-sous-titre">{t("identite")}</h2>
        <Champ nom="nom" label={t("nom")} defaultValue={valeurs.nom} erreur={etat?.erreurs?.nom} maxLength={80} />
        <Champ nom="adresse" label={t("adresse")} aide={t("adresseAide")} defaultValue={valeurs.adresse} erreur={etat?.erreurs?.adresse} maxLength={160} />
        <Champ nom="whatsapp" type="tel" inputMode="tel" label={t("whatsapp")} aide={t("whatsappAide")} defaultValue={valeurs.whatsapp} erreur={etat?.erreurs?.whatsapp} maxLength={20} />
      </Carte>

      <Carte grande as="section" className="flex flex-col gap-4">
        <div>
          <h2 className="text-sous-titre">{t("horaires")}</h2>
          <p className="text-texte-doux">{t("horairesAide")}</p>
          {!horairesEnregistres && !etat?.ok && <p className="font-semibold">{t("nonEnregistres")}</p>}
        </div>
        <div className="grid gap-6 bureau:grid-cols-2">
          <ChampsService creneau="MIDI" valeurs={valeurs.services.MIDI} erreur={etat?.erreurs?.MIDI} />
          <ChampsService creneau="SOIR" valeurs={valeurs.services.SOIR} erreur={etat?.erreurs?.SOIR} />
        </div>
      </Carte>

      <Carte grande as="section" className="flex flex-col gap-4">
        <div>
          <h2 className="text-sous-titre">{t("couleurs")}</h2>
          <p className="text-texte-doux">{t("couleursAide")}</p>
        </div>
        <div className="flex flex-wrap items-end gap-5">
          {(["principale", "secondaire"] as const).map((c) => (
            <label key={c} className="flex cursor-pointer flex-col gap-1.5 text-petit font-semibold">
              {t(c)}
              <input type="color" name={c} value={couleurs[c]} onChange={(e) => setCouleurs({ ...couleurs, [c]: e.target.value })} className="h-12 w-28 cursor-pointer rounded-field border border-texte-doux bg-surface p-1" />
            </label>
          ))}
          {/* Seul endroit où les couleurs du restaurant s'affichent dans l'application : l'aperçu de ses affiches. */}
          <div role="img" aria-label={t("apercu")} className="flex min-h-20 min-w-48 flex-1 items-center justify-center rounded-box p-4 font-titre text-sous-titre font-semibold" style={{ backgroundColor: couleurs.principale, color: couleurs.secondaire }}>
            {t("apercuTexte")}
          </div>
        </div>
        {etat?.erreurs?.couleurs && <Message ton="erreur">{etat.erreurs.couleurs}</Message>}
      </Carte>

      {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
      <Bouton type="submit" chargement={enCours} className="self-start">
        {t("enregistrer")}
      </Bouton>
    </form>
  );
}

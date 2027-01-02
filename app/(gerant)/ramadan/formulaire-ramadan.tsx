"use client";

import { startTransition, useActionState, useState } from "react";
import { CalendarDays, Clock, Utensils } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Champ } from "@/components/ui/champ";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";
import { annulerRamadan, enregistrerRamadan, type EtatRamadan } from "./actions";

type Service = "MIDI" | "SOIR";
type Heures = { debut: string; fin: string; servi: boolean };
type Valeurs = {
  debut: string;
  fin: string;
  services: Record<Service, Heures>;
};

function ChampsService({ service, heures, erreur }: { service: Service; heures: Heures; erreur?: string }) {
  const t = useTranslations("ramadan");
  const [servi, setServi] = useState(heures.servi);
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1 font-titre text-sous-titre font-semibold">{t(`services.${service}`)}</legend>
      <p className="text-petit text-texte-doux">{t(`servicesAide.${service}`)}</p>
      {service === "MIDI" && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="MIDI-servi" checked={servi} onChange={(e) => setServi(e.target.checked)} className="toggle" />
          {t("servi")}
        </label>
      )}
      <div hidden={!servi} className={servi ? "grid grid-cols-2 gap-3" : undefined}>
        <Champ nom={`${service}-debut`} type="time" label={t("de")} defaultValue={heures.debut} />
        <Champ nom={`${service}-fin`} type="time" label={t("a")} defaultValue={heures.fin} />
      </div>
      {erreur && <Message ton="erreur">{erreur}</Message>}
    </fieldset>
  );
}

/** Dates et horaires du Ramadan, avec un rappel de ce que chaque client peut prendre (F-53). */
export function FormulaireRamadan({ valeurs }: { valeurs: Valeurs }) {
  const t = useTranslations("ramadan");
  const [etat, envoyer, enCours] = useActionState<EtatRamadan, FormData>(enregistrerRamadan, null);
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      <Carte grande as="section" className="flex flex-col gap-4">
        <TitreSection icone={<CalendarDays size={20} />} titre={t("dates")} aide={t("datesAide")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ nom="debut" type="date" label={t("debut")} defaultValue={valeurs.debut} erreur={etat?.erreurs?.debut} />
          <Champ nom="fin" type="date" label={t("fin")} defaultValue={valeurs.fin} erreur={etat?.erreurs?.fin} />
        </div>
      </Carte>

      <Carte grande as="section" className="flex flex-col gap-5">
        <TitreSection icone={<Clock size={20} />} titre={t("horaires")} aide={t("horairesAide")} />
        <div className="grid gap-6 bureau:grid-cols-2">
          {(["MIDI", "SOIR"] as const).map((s) => (
            <ChampsService key={s} service={s} heures={valeurs.services[s]} erreur={etat?.erreurs?.[s]} />
          ))}
        </div>
      </Carte>

      <Carte grande as="section" className="flex flex-col gap-4">
        <TitreSection icone={<Utensils size={20} />} titre={t("abonnements")} aide={t("abonnementsAide")} />
        <ul className="grid gap-3 bureau:grid-cols-3">
          {(["repas", "diner", "lesDeux"] as const).map((c) => (
            <li key={c} className="rounded-field bg-base-200 p-4">
              <p className="font-semibold">{t(`qui.${c}`)}</p>
              <p className="text-petit">{t(`quand.${c}`)}</p>
            </li>
          ))}
        </ul>
        <p className="text-petit text-texte-doux">{t("repasInchanges")}</p>
      </Carte>

      {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
      <Bouton type="submit" chargement={enCours} className="self-start">
        {t("enregistrer")}
      </Bouton>
    </form>
  );
}

export function AnnulerRamadan({ id }: { id: string }) {
  const t = useTranslations("ramadan");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)}>
        {t("annuler")}
      </Bouton>
      {ouverte && (
        <Fenetre titre={t("annuler")} onFermer={() => setOuverte(false)}>
          <form action={annulerRamadan.bind(null, id)} className="flex flex-col gap-4">
            <p>{t("annulerAide")}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <Bouton variante="discret" onClick={() => setOuverte(false)}>
                {t("garder")}
              </Bouton>
              <Bouton type="submit" variante="danger">
                {t("annulerConfirmer")}
              </Bouton>
            </div>
          </form>
        </Fenetre>
      )}
    </>
  );
}

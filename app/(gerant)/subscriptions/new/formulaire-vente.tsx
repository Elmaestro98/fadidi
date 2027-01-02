"use client";

import { startTransition, useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Ambiance } from "@/components/ui/ambiance";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import type { Renouvellement } from "@/lib/abonnements/vente";
import { formaterFcfa } from "@/lib/format";
import { vendre, type EtatVente } from "../actions";

export type FormuleEnVente = {
  id: string;
  nom: string;
  detail: string;
  /** Déjà mis en forme : « 25 000 FCFA ». */
  prix: string;
  prixFcfa: number;
  /** Vide pour une formule illimitée. */
  nombreRepas: number | null;
  /** Date de fin si elle est vendue aujourd'hui, fermetures comprises. */
  dateFin: string;
};

const MOYENS = ["ESPECES", "WAVE", "ORANGE_MONEY"] as const;

const CHOIX =
  "cursor-pointer rounded-box bg-base-200 has-checked:bg-primary has-checked:text-primary-content has-focus-visible:outline-3 has-focus-visible:outline-offset-2";

/** Même numéro, quelle que soit la façon de l'écrire : on compare les 9 derniers chiffres. */
const memeNumero = (a: string, b: string) => a.replace(/\D/g, "").slice(-9) === b.replace(/\D/g, "").slice(-9);

/** Formulaire de vente et récapitulatif en direct (F-42). */
export function FormulaireVente({
  cle,
  restaurant,
  formules,
  client,
  renouvellementInitial,
}: {
  cle: string;
  restaurant: string;
  formules: FormuleEnVente[];
  /** Vide pour un nouveau client, rempli pour un renouvellement. */
  client: { nom: string; telephone: string };
  /** Déjà connu quand on arrive par « Renouveler ». */
  renouvellementInitial: Renouvellement | null;
}) {
  const t = useTranslations("vente");
  const [etat, envoyer, enCours] = useActionState<EtatVente, FormData>(vendre.bind(null, cle), null);
  const [nom, setNom] = useState(client.nom);
  const [telephone, setTelephone] = useState(client.telephone);
  const [debut, setDebut] = useState<"lendemain" | "aujourdhui">("lendemain");
  const [formuleId, setFormuleId] = useState(formules[0].id);
  const [moyen, setMoyen] = useState<(typeof MOYENS)[number]>("ESPECES");
  const formule = formules.find((f) => f.id === formuleId);
  // Null : tout est payé, tant que le gérant n'écrit pas un autre montant.
  const [recuSaisi, setRecu] = useState<string | null>(null);
  const prix = formule?.prixFcfa ?? 0;
  const recu = (recuSaisi ?? String(prix)).replace(/\s/g, "");
  const reste = /^\d+$/.test(recu) ? Math.max(0, prix - Number(recu)) : 0;
  // Affiché seulement tant que le numéro saisi est bien celui du client concerné.
  const renouvellement = [etat?.renouvellement, renouvellementInitial].find((r) => r && memeNumero(r.telephone, telephone));
  const enchaine = renouvellement && debut === "lendemain" ? renouvellement : null;
  const erreur = (champ: string) => etat?.erreurs?.[champ];

  return (
    <form
      noValidate
      className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]"
      onSubmit={(e) => {
        // Envoi à la main : avec action={…}, React viderait le formulaire après une erreur.
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
    >
      <Carte grande className="flex min-w-0 flex-col gap-7">
        {etat?.message && <Message ton="erreur">{etat.message}</Message>}

        <section className="flex flex-col gap-3">
          <h2 className="text-sous-titre">{t("client")}</h2>
          <div className="grid gap-4 bureau:grid-cols-2">
            <Champ nom="nom" label={t("nom")} value={nom} onChange={(e) => setNom(e.target.value)} erreur={erreur("nom")} autoComplete="off" maxLength={80} required />
            <Champ nom="telephone" label={t("telephone")} type="tel" inputMode="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} erreur={erreur("telephone")} autoComplete="off" maxLength={20} required />
          </div>
          {etat?.confirmation && (
            <div className="flex flex-col gap-2 rounded-box bg-base-200 p-4">
              <p>{etat.confirmation.message}</p>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
                <input key={etat.confirmation.telephone} type="checkbox" name="numeroConfirme" value={etat.confirmation.telephone} className="checkbox checkbox-primary" />
                {t("confirmation.case")}
              </label>
            </div>
          )}
        </section>

        <fieldset>
          <legend className="mb-3 font-titre text-sous-titre font-semibold">{t("formule")}</legend>
          <div className="grid gap-3 bureau:grid-cols-3">
            {formules.map((f) => (
              <label key={f.id} className={`${CHOIX} flex flex-col p-4`}>
                <input type="radio" name="formuleId" value={f.id} checked={f.id === formuleId} onChange={() => {
                  setFormuleId(f.id);
                  setRecu(null);
                }} className="sr-only" />
                <span className="font-titre text-sous-titre font-semibold">{f.nom}</span>
                <span className="mb-4 text-petit">{f.detail}</span>
                <span className="mt-auto font-titre text-sous-titre font-semibold tabular-nums">{f.prix}</span>
              </label>
            ))}
          </div>
          {erreur("formuleId") && <p className="mt-2 text-petit font-semibold text-error">{erreur("formuleId")}</p>}
        </fieldset>

        {renouvellement && (
          <fieldset>
            <legend className="mb-3 font-titre text-sous-titre font-semibold">{t("debut.titre")}</legend>
            <input type="hidden" name="debutPour" value={renouvellement.telephone} />
            <p className="mb-3">
              {renouvellement.repasRestants === null
                ? t("debut.enCoursIllimite", { formule: renouvellement.formule, fin: renouvellement.fin })
                : t("debut.enCours", { formule: renouvellement.formule, fin: renouvellement.fin, n: renouvellement.repasRestants })}
            </p>
            <div className="grid gap-3 bureau:grid-cols-2">
              {(["lendemain", "aujourdhui"] as const).map((d) => (
                <label key={d} className={`${CHOIX} flex flex-col p-4`}>
                  <input type="radio" name="debut" value={d} checked={d === debut} onChange={() => setDebut(d)} className="sr-only" />
                  <span className="font-titre font-semibold">{d === "lendemain" ? t("debut.lendemain", { date: renouvellement.debut }) : t("debut.aujourdhui")}</span>
                  <span className="text-petit">{t(`debut.${d}Aide`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className="mb-3 font-titre text-sous-titre font-semibold">{t("paiement")}</legend>
          <div className="grid gap-3 bureau:grid-cols-3">
            {MOYENS.map((m) => (
              <label key={m} className={`${CHOIX} flex min-h-13 items-center justify-center p-3 font-titre font-semibold`}>
                <input type="radio" name="moyen" value={m} checked={m === moyen} onChange={() => setMoyen(m)} className="sr-only" />
                {t(`moyens.${m}`)}
              </label>
            ))}
          </div>
          <p className="mt-3 text-petit text-texte-doux">{t("paiementAide")}</p>
          {prix > 0 && (
            <Champ
              nom="montantRecu"
              label={t("montantRecu")}
              aide={reste > 0 ? t("montantRecuReste", { reste: formaterFcfa(reste) }) : t("montantRecuAide")}
              inputMode="numeric"
              value={recuSaisi ?? String(prix)}
              onChange={(e) => setRecu(e.target.value)}
              erreur={erreur("montantRecu")}
              autoComplete="off"
              maxLength={10}
              className="mt-4"
            />
          )}
          {moyen !== "ESPECES" && (
            <Champ nom="reference" label={t("reference")} aide={t("referenceAide")} erreur={erreur("reference")} autoComplete="off" maxLength={80} className="mt-4" />
          )}
        </fieldset>
      </Carte>

      <Ambiance nom="marque" as="section" className="flex flex-col gap-6 rounded-bloc p-5 bureau:p-6">
        <h2 className="sr-only">{t("recapitulatif")}</h2>
        <div>
          <p className="text-petit">{restaurant}</p>
          <p className="font-titre text-titre font-semibold break-words">{nom.trim() || t("nouveauClient")}</p>
        </div>
        {formule && (
          <>
            {formule.nombreRepas === null ? (
              <p className="font-titre text-titre font-semibold text-accent">{t("illimite")}</p>
            ) : (
              <p className="flex flex-col">
                <span className="font-titre text-geant font-semibold tabular-nums text-accent">{formule.nombreRepas}</span>
                {t("repas", { n: formule.nombreRepas })}
              </p>
            )}
            <dl className="flex flex-col gap-2.5">
              {[
                ...(enchaine ? [[t("aPartirDu"), enchaine.debut]] : []),
                [t("jusquau"), enchaine?.dateFinParFormule[formule.id] ?? formule.dateFin],
                [t("moyen"), t(`moyens.${moyen}`)],
                [t("total"), formule.prix],
                ...(reste > 0 ? [[t("reste"), formaterFcfa(reste)]] : []),
              ].map(([libelle, valeur]) => (
                <div key={libelle} className="flex justify-between gap-4">
                  <dt>{libelle}</dt>
                  <dd className="text-right font-semibold tabular-nums">{valeur}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        <Bouton type="submit" taille="grand" pleineLargeur chargement={enCours}>
          {t("enregistrer")}
        </Bouton>
      </Ambiance>
    </form>
  );
}

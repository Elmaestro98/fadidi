"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Ambiance } from "@/components/ui/ambiance";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { Selection } from "@/components/ui/selection";
import { JOURS_MAX, MOYENS_REPRISE, type ChampReprise } from "@/lib/abonnements/reprise-validation";
import { ajouterJours } from "@/lib/dates";
import { ecrireJour, lireJour } from "@/lib/fermetures/validation";
import { formaterDate, formaterFcfa } from "@/lib/format";
import { reprendre, type EtatReprise } from "./actions";

export type FormuleReprise = { id: string; nom: string; prixFcfa: number; /** Null : illimitée. */ nombreRepas: number | null; dureeJours: number };
type Props = { cle: string; aujourdhui: string; formules: FormuleReprise[] };

/** Un abonné après l'autre : après chaque enregistrement, un formulaire vide garde la même formule. */
export function FormulaireReprise({ cle: premiereCle, aujourdhui, formules }: Props) {
  const [cle, setCle] = useState(premiereCle);
  const [formuleId, setFormuleId] = useState(formules[0].id);
  const [fait, setFait] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      {fait && <Message ton="succes">{fait}</Message>}
      <Fiche
        key={cle}
        cle={cle}
        suivante={fait !== null}
        aujourdhui={aujourdhui}
        formule={formules.find((f) => f.id === formuleId) ?? formules[0]}
        formules={formules}
        onFormule={setFormuleId}
        onFait={(message, prochaine) => {
          setFait(message);
          setCle(prochaine);
        }}
      />
    </div>
  );
}

type FicheProps = { cle: string; suivante: boolean; aujourdhui: string; formule: FormuleReprise; formules: FormuleReprise[]; onFormule: (id: string) => void; onFait: (message: string, cle: string) => void };

function Fiche({ cle, suivante, aujourdhui, formule, formules, onFormule, onFait }: FicheProps) {
  const t = useTranslations("reprise");
  const [enCours, demarrer] = useTransition();
  const [etat, setEtat] = useState<Extract<EtatReprise, { ok: false }> | null>(null);
  const [nom, setNom] = useState("");
  const [debut, setDebut] = useState("");
  const [restants, setRestants] = useState("");
  // Null : valeur de la formule, tant que le gérant ne l'a pas changée.
  const [finSaisie, setFin] = useState<string | null>(null);
  const [prixSaisi, setPrix] = useState<string | null>(null);
  const [payeSaisi, setPaye] = useState<string | null>(null);
  const [totalSaisi, setTotal] = useState<string | null>(null);

  const auj = lireJour(aujourdhui) ?? new Date();
  const jourDebut = lireJour(debut);
  const fin = finSaisie ?? (jourDebut ? ecrireJour(ajouterJours(jourDebut, formule.dureeJours - 1)) : "");
  const prix = prixSaisi ?? String(formule.prixFcfa);
  const paye = payeSaisi ?? prix;
  const total = totalSaisi ?? String(formule.nombreRepas ?? "");
  const illimitee = formule.nombreRepas === null;
  const erreur = (champ: ChampReprise) => etat?.erreurs?.[champ];
  const lireNombre = (v: string) => (/^[\d\s]+$/.test(v) ? Number(v.replace(/\s/g, "")) : null);
  const [nReste, nTotal, nPrix, nPaye, jourFin] = [lireNombre(restants), lireNombre(total), lireNombre(prix), lireNombre(paye), lireJour(fin)];
  const du = nPrix !== null && nPaye !== null ? Math.max(0, nPrix - nPaye) : 0;

  return (
    <form
      noValidate
      className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        demarrer(async () => {
          const resultat = await reprendre(cle, donnees).catch((): EtatReprise => ({ ok: false, message: t("erreurs.reseau") }));
          if (resultat.ok) onFait(resultat.message, resultat.cle);
          else setEtat(resultat);
        });
      }}
    >
      <Carte grande className="flex min-w-0 flex-col gap-7">
        {etat && <Message ton="erreur">{etat.message}</Message>}

        <section className="flex flex-col gap-3">
          <h2 className="text-sous-titre">{t("client")}</h2>
          <div className="grid gap-4 bureau:grid-cols-2">
            <Champ nom="nom" label={t("nom")} value={nom} onChange={(e) => setNom(e.target.value)} erreur={erreur("nom")} autoFocus={suivante} autoComplete="off" maxLength={80} required />
            <Champ nom="telephone" label={t("telephone")} type="tel" inputMode="tel" erreur={erreur("telephone")} autoComplete="off" maxLength={20} required />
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

        <section className="flex flex-col gap-3">
          <h2 className="text-sous-titre">{t("abonnement")}</h2>
          <div className="grid gap-4 bureau:grid-cols-2">
            <Selection
              nom="formuleId"
              label={t("formule")}
              value={formule.id}
              options={formules.map((f) => ({ valeur: f.id, texte: f.nom }))}
              onChange={(e) => {
                onFormule(e.target.value);
                setFin(null);
                setPrix(null);
                setPaye(null);
                setTotal(null);
              }}
              className="bureau:col-span-2"
            />
            {!illimitee && (
              <>
                <Champ nom="nombreRepas" label={t("nombreRepas")} inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} erreur={erreur("nombreRepas")} autoComplete="off" maxLength={4} required />
                <Champ nom="repasRestants" label={t("repasRestants")} aide={t("repasRestantsAide")} inputMode="numeric" value={restants} onChange={(e) => setRestants(e.target.value)} erreur={erreur("repasRestants")} autoComplete="off" maxLength={4} required />
              </>
            )}
            <Champ nom="dateDebut" label={t("dateDebut")} type="date" value={debut} min={ecrireJour(ajouterJours(auj, -JOURS_MAX))} max={aujourdhui} onChange={(e) => setDebut(e.target.value)} erreur={erreur("dateDebut")} required />
            <Champ nom="dateFin" label={t("dateFin")} aide={t("dateFinAide")} type="date" value={fin} min={aujourdhui} max={ecrireJour(ajouterJours(auj, JOURS_MAX))} onChange={(e) => setFin(e.target.value)} erreur={erreur("dateFin")} required />
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-sous-titre">{t("paiement")}</h2>
          <div className="grid gap-4 bureau:grid-cols-2">
            <Champ nom="prixFcfa" label={t("prixFcfa")} inputMode="numeric" value={prix} onChange={(e) => setPrix(e.target.value)} erreur={erreur("prixFcfa")} autoComplete="off" maxLength={9} required />
            <Champ nom="montantPaye" label={t("montantPaye")} inputMode="numeric" value={paye} onChange={(e) => setPaye(e.target.value)} erreur={erreur("montantPaye")} autoComplete="off" maxLength={9} required />
            <Selection nom="moyen" label={t("moyen")} defaultValue="ESPECES" options={MOYENS_REPRISE.map((m) => ({ valeur: m, texte: t(`moyens.${m}`) }))} />
          </div>
          <p className="text-petit text-texte-doux">{t("paiementAide")}</p>
        </section>
      </Carte>

      <Ambiance nom="marque" as="section" className="flex flex-col gap-5 rounded-bloc p-5 bureau:p-6">
        <div>
          <p className="text-petit">{t("recapitulatif")}</p>
          <p className="font-titre text-titre font-semibold break-words">{nom.trim() || t("nouveau")}</p>
        </div>
        {illimitee ? (
          <p className="font-titre text-titre font-semibold text-accent">{t("illimite")}</p>
        ) : (
          <p className="flex flex-col">
            <span className="font-titre text-geant font-semibold text-accent tabular-nums">{nReste ?? "–"}</span>
            {t("reste", { n: nReste ?? 0 })}
            {nReste !== null && nTotal !== null && nReste <= nTotal && <span className="text-petit">{t("dejaPris", { n: nTotal - nReste, total: nTotal })}</span>}
          </p>
        )}
        <dl className="flex flex-col gap-2.5">
          {[
            [t("formule"), formule.nom],
            [t("jusquau"), jourFin ? formaterDate(jourFin) : "–"],
            [t("paye"), nPaye === null ? "–" : formaterFcfa(nPaye)],
            ...(du > 0 ? [[t("du"), formaterFcfa(du)]] : []),
          ].map(([libelle, valeur]) => (
            <div key={libelle} className="flex justify-between gap-4">
              <dt>{libelle}</dt>
              <dd className="min-w-0 text-right font-semibold break-words tabular-nums">{valeur}</dd>
            </div>
          ))}
        </dl>
        <Bouton type="submit" taille="grand" pleineLargeur chargement={enCours}>
          {t("enregistrer")}
        </Bouton>
      </Ambiance>
    </form>
  );
}

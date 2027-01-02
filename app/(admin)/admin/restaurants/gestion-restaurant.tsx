"use client";

import { useState, useTransition } from "react";
import { CirclePause, CirclePlay, Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { modifier, reactiver, suspendre, type EtatAdmin } from "./actions";
import { FormulaireRestaurant, type Offre } from "./formulaires";

type Restaurant = { id: string; nom: string; adresse: string | null; actif: boolean };

/** « Nouveau restaurant » : le formulaire de création dans une fenêtre (F-60). */
export function NouveauRestaurant({ offres }: { offres: Offre[] }) {
  const t = useTranslations("admin");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton onClick={() => setOuverte(true)}>
        <Plus aria-hidden size={20} />
        {t("nouveau")}
      </Bouton>
      {ouverte && (
        <Fenetre titre={t("nouveau")} onFermer={() => setOuverte(false)}>
          <FormulaireRestaurant offres={offres} />
        </Fenetre>
      )}
    </>
  );
}

/** Modifier, suspendre ou réactiver : en icônes au bout d'une ligne, ou en boutons sur la fiche. */
export function ActionsRestaurant({ restaurant, icones = false }: { restaurant: Restaurant; icones?: boolean }) {
  const t = useTranslations("admin");
  const [ouverte, setOuverte] = useState<"modifier" | "statut" | null>(null);
  const fermer = () => setOuverte(null);
  const { nom, actif } = restaurant;
  const IconeStatut = actif ? CirclePause : CirclePlay;
  const actions = [
    { cle: "modifier", texte: t("modifier"), complet: t("modifierDe", { nom }), icone: <Pencil aria-hidden size={20} /> },
    { cle: "statut", texte: t(actif ? "suspendreCourt" : "reactiverCourt"), complet: t(actif ? "suspendreDe" : "reactiverDe", { nom }), icone: <IconeStatut aria-hidden size={20} /> },
  ] as const;
  return (
    <div className={icones ? "flex shrink-0 justify-end gap-1 bureau:w-25" : "flex flex-wrap gap-2"}>
      {actions.map((a) =>
        icones ? (
          <button key={a.cle} type="button" onClick={() => setOuverte(a.cle)} aria-label={a.complet} title={a.texte} className="btn btn-ghost btn-square">
            {a.icone}
          </button>
        ) : (
          <Bouton key={a.cle} variante="discret" onClick={() => setOuverte(a.cle)}>
            {a.icone}
            {a.texte}
          </Bouton>
        ),
      )}
      {ouverte && <FenetreAction key={ouverte} quoi={ouverte} titre={actions.find((a) => a.cle === ouverte)!.complet} restaurant={restaurant} onFermer={fermer} />}
    </div>
  );
}

function FenetreAction({ quoi, titre, restaurant, onFermer }: { quoi: "modifier" | "statut"; titre: string; restaurant: Restaurant; onFermer: () => void }) {
  const t = useTranslations("admin");
  const [etat, setEtat] = useState<EtatAdmin>(null);
  const [enCours, demarrer] = useTransition();
  const { id, nom, adresse, actif } = restaurant;
  const suspension = quoi === "statut" && actif;
  const action = quoi === "modifier" ? modifier : actif ? suspendre : reactiver;
  return (
    <Fenetre titre={titre} onFermer={onFermer}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          demarrer(async () => {
            const resultat = await action(id, donnees).catch((): EtatAdmin => ({ message: t("erreurs.reseau") }));
            if (resultat?.ok) onFermer();
            else setEtat(resultat);
          });
        }}
      >
        {etat?.message && <Message ton="erreur">{etat.message}</Message>}
        {quoi === "modifier" ? (
          <>
            <Champ id={`nom-${id}`} nom="nom" label={t("nom")} defaultValue={nom} erreur={etat?.erreurs?.nom} maxLength={80} autoComplete="off" />
            <Champ id={`adresse-${id}`} nom="adresse" label={t("adresse")} aide={t("adresseAide")} defaultValue={adresse ?? ""} erreur={etat?.erreurs?.adresse} maxLength={160} autoComplete="off" />
          </>
        ) : (
          <p>{t(actif ? "suspendreAide" : "reactiverAide")}</p>
        )}
        {suspension && <Champ id={`motif-${id}`} nom="motif" label={t("motif")} aide={t("motifAide")} erreur={etat?.erreurs?.motif} maxLength={200} autoComplete="off" />}
        <div className="flex flex-wrap justify-end gap-2">
          <Bouton variante="discret" onClick={onFermer}>
            {t("fermer")}
          </Bouton>
          <Bouton type="submit" variante={suspension ? "danger" : "principal"} chargement={enCours}>
            {t(quoi === "modifier" ? "enregistrer" : actif ? "suspendreConfirmer" : "reactiver")}
          </Bouton>
        </div>
      </form>
    </Fenetre>
  );
}

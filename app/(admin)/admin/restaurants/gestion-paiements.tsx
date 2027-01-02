"use client";

import { useState } from "react";
import { CalendarClock, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Selection } from "@/components/ui/selection";
import { annulerPaiement, changerEssai, enregistrerPaiement } from "./actions";
import { FenetreFormulaire } from "./fenetre-formulaire";

const MOIS = [1, 2, 3, 6, 12];

type PaiementProps = {
  restaurantId: string;
  /** Prix de l'offre pour un mois, en FCFA. */
  prix: number;
  /** Jours au format « 2026-12-31 ». */
  debut: string;
  aujourdhui: string;
};

/** Noter un paiement reçu : le montant suit le nombre de mois, et reste modifiable (remise). */
export function EnregistrerPaiement({ restaurantId, prix, debut, aujourdhui }: PaiementProps) {
  const t = useTranslations("admin.facturation");
  const [ouverte, setOuverte] = useState(false);
  const [montant, setMontant] = useState(String(prix));
  return (
    <>
      <Bouton
        onClick={() => {
          setMontant(String(prix));
          setOuverte(true);
        }}
      >
        <Plus aria-hidden size={20} />
        {t("enregistrer")}
      </Bouton>
      {ouverte && (
        <FenetreFormulaire titre={t("enregistrer")} bouton={t("confirmer")} envoyer={(d) => enregistrerPaiement(restaurantId, d)} onFermer={() => setOuverte(false)}>
          {(etat) => (
            <>
              <Selection
                nom="mois"
                label={t("duree")}
                defaultValue="1"
                onChange={(e) => setMontant(String(prix * Number(e.target.value)))}
                options={MOIS.map((n) => ({ valeur: String(n), texte: t("mois", { n }) }))}
              />
              <Champ nom="montant" inputMode="numeric" label={t("montant")} aide={t("montantAide")} value={montant} onChange={(e) => setMontant(e.target.value)} erreur={etat?.erreurs?.montant} maxLength={12} autoComplete="off" />
              <Selection nom="moyen" label={t("moyen")} defaultValue="WAVE" options={(["WAVE", "ORANGE_MONEY", "ESPECES", "AUTRE"] as const).map((m) => ({ valeur: m, texte: t(`moyens.${m}`) }))} />
              <Champ nom="reference" label={t("reference")} erreur={etat?.erreurs?.reference} maxLength={80} autoComplete="off" />
              <Champ nom="recuLe" type="date" label={t("recuLe")} defaultValue={aujourdhui} max={aujourdhui} erreur={etat?.erreurs?.recuLe} />
              <Champ nom="debut" type="date" label={t("debut")} aide={t("debutAide")} defaultValue={debut} erreur={etat?.erreurs?.debut} />
            </>
          )}
        </FenetreFormulaire>
      )}
    </>
  );
}

/** Fixer ou prolonger la période d'essai. */
export function ChangerEssai({ restaurantId, fin }: { restaurantId: string; fin: string }) {
  const t = useTranslations("admin.facturation");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)}>
        <CalendarClock aria-hidden size={20} />
        {t("essai")}
      </Bouton>
      {ouverte && (
        <FenetreFormulaire titre={t("essai")} bouton={t("essaiConfirmer")} envoyer={(d) => changerEssai(restaurantId, d)} onFermer={() => setOuverte(false)}>
          {(etat) => <Champ nom="essai" type="date" label={t("essaiFin")} aide={t("essaiAide")} defaultValue={fin} erreur={etat?.erreurs?.essai} />}
        </FenetreFormulaire>
      )}
    </>
  );
}

/** Annuler un paiement saisi par erreur : la ligne reste, avec le motif. */
export function AnnulerPaiement({ restaurantId, paiementId, montant }: { restaurantId: string; paiementId: string; montant: string }) {
  const t = useTranslations("admin");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)}>
        {t("facturation.annuler")}
      </Bouton>
      {ouverte && (
        <FenetreFormulaire titre={t("facturation.annulerTitre", { montant })} bouton={t("facturation.annulerConfirmer")} danger envoyer={(d) => annulerPaiement(restaurantId, paiementId, d)} onFermer={() => setOuverte(false)}>
          {(etat) => (
            <>
              <p>{t("facturation.annulerAide")}</p>
              <Champ id={`motif-${paiementId}`} nom="motif" label={t("motif")} erreur={etat?.erreurs?.motif} maxLength={200} autoComplete="off" />
            </>
          )}
        </FenetreFormulaire>
      )}
    </>
  );
}

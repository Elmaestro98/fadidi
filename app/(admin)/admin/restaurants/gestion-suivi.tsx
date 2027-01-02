"use client";

import { useState } from "react";
import { NotebookPen, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { ZoneTexte } from "@/components/ui/zone-texte";
import { ecrireNote, modifierContact } from "./actions";
import { FenetreFormulaire } from "./fenetre-formulaire";

/** Personne à joindre dans le restaurant, et son numéro. */
export function ModifierContact({ restaurantId, nom, telephone }: { restaurantId: string; nom: string; telephone: string }) {
  const t = useTranslations("admin");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)}>
        <Pencil aria-hidden size={18} />
        {t("suivi.modifierContact")}
      </Bouton>
      {ouverte && (
        <FenetreFormulaire titre={t("suivi.contact")} bouton={t("enregistrer")} envoyer={(d) => modifierContact(restaurantId, d)} onFermer={() => setOuverte(false)}>
          {(etat) => (
            <>
              <Champ nom="contactNom" label={t("suivi.contactNom")} defaultValue={nom} erreur={etat?.erreurs?.contactNom} maxLength={80} autoComplete="off" />
              <Champ nom="telephone" type="tel" label={t("suivi.telephone")} aide={t("suivi.telephoneAide")} defaultValue={telephone} erreur={etat?.erreurs?.telephone} maxLength={20} autoComplete="off" />
            </>
          )}
        </FenetreFormulaire>
      )}
    </>
  );
}

export function NouvelleNote({ restaurantId, aujourdhui }: { restaurantId: string; aujourdhui: string }) {
  const t = useTranslations("admin.suivi");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)}>
        <NotebookPen aria-hidden size={18} />
        {t("nouvelleNote")}
      </Bouton>
      {ouverte && (
        <FenetreFormulaire titre={t("nouvelleNote")} bouton={t("noter")} envoyer={(d) => ecrireNote(restaurantId, d)} onFermer={() => setOuverte(false)}>
          {(etat) => (
            <>
              <ZoneTexte nom="texte" label={t("texte")} aide={t("texteAide")} erreur={etat?.erreurs?.texte} maxLength={500} />
              <Champ nom="rappel" type="date" label={t("rappel")} aide={t("rappelAide")} min={aujourdhui} erreur={etat?.erreurs?.rappel} />
            </>
          )}
        </FenetreFormulaire>
      )}
    </>
  );
}

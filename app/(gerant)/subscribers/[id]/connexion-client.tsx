"use client";

import { startTransition, useActionState } from "react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { enregistrerNumeros, signalerPerte, type EtatConnexion } from "../actions";

/** Changer les numéros du client, une fois la personne vérifiée (F-14). */
export function FormulaireNumeros({ clientId, telephone, telephone2 }: { clientId: string; telephone: string; telephone2: string }) {
  const t = useTranslations("connexionClient");
  const [etat, envoyer, enCours] = useActionState<EtatConnexion, FormData>(enregistrerNumeros.bind(null, clientId), null);
  return (
    <details>
      <summary className="btn btn-ghost list-none">{t("changerNumeros")}</summary>
      <form
        noValidate
        className="mt-3 flex flex-col gap-4 rounded-box bg-base-100 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          startTransition(() => envoyer(donnees));
        }}
      >
        {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
        <p>{t("verifier")}</p>
        <Champ nom="telephone" type="tel" inputMode="tel" label={t("principal")} defaultValue={telephone} erreur={etat?.erreurs?.telephone} autoComplete="off" />
        <Champ nom="telephone2" type="tel" inputMode="tel" label={t("second")} aide={t("secondAide")} defaultValue={telephone2} erreur={etat?.erreurs?.telephone2} autoComplete="off" />
        <Bouton type="submit" chargement={enCours} className="self-start">
          {t("enregistrer")}
        </Bouton>
      </form>
    </details>
  );
}

/** Téléphone perdu ou volé : bloque les QR et déconnecte le client partout (F-55). */
export function TelephonePerdu({ clientId, nom }: { clientId: string; nom: string }) {
  const t = useTranslations("connexionClient");
  const [etat, envoyer, enCours] = useActionState<EtatConnexion>(signalerPerte.bind(null, clientId), null);
  return (
    <details>
      <summary className="btn btn-ghost list-none">{t("perdu")}</summary>
      <form action={envoyer} className="mt-3 flex flex-col gap-4 rounded-box bg-base-100 p-4">
        {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
        <p>{t("perduAide", { nom })}</p>
        <Bouton type="submit" variante="danger" chargement={enCours} className="self-start">
          {t("bloquer")}
        </Bouton>
      </form>
    </details>
  );
}

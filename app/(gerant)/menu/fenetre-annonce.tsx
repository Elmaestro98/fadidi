"use client";

import { useEffect, useState, useTransition } from "react";
import { BellRing } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Creneau } from "@prisma/client";
import { Bouton } from "@/components/ui/bouton";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { lireAnnonce, prevenirAbonnes, type EtatMenu } from "./actions";

type Props = { jour: string; creneau: Creneau; onFermer: () => void; onEnvoye: (etat: EtatMenu) => void };
type Apercu = Awaited<ReturnType<typeof lireAnnonce>>;

/** Aperçu de la notification et nombre d'abonnés, avant un envoi qui ne se reprend pas. */
export function FenetreAnnonce({ jour, creneau, onFermer, onEnvoye }: Props) {
  const t = useTranslations("menu.annonce");
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    let abandon = false;
    lireAnnonce(jour, creneau).then(
      (a) => !abandon && setApercu(a),
      () => !abandon && setErreur(t("reseau")),
    );
    return () => {
      abandon = true;
    };
  }, [jour, creneau, t]);

  const envoyer = () =>
    demarrer(async () => {
      setErreur(null);
      const etat = await prevenirAbonnes(jour, creneau).catch(() => null);
      if (etat?.ok) onEnvoye(etat);
      // Réponse perdue : l'envoi a peut-être eu lieu, et la page à jour le dira.
      else setErreur(etat?.message ?? t("reseau"));
    });

  return (
    <Fenetre titre={t("titre")} onFermer={onFermer}>
      {!apercu && !erreur && <span className="loading loading-spinner self-center" aria-label={t("preparation")} />}
      {apercu && !apercu.ok && <Message>{apercu.message}</Message>}
      {apercu?.ok && (
        <>
          <div className="flex items-start gap-3 rounded-box bg-base-200 p-4">
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-field bg-primary text-primary-content">
              <BellRing size={20} />
            </span>
            <div className="min-w-0">
              <p className="font-semibold break-words">{apercu.titre}</p>
              <p className="break-words">{apercu.corps}</p>
            </div>
          </div>
          <p>{t("nombre", { n: apercu.nombre })}</p>
          <p className="text-petit text-texte-doux">{t("aide")}</p>
        </>
      )}
      {erreur && <Message ton="erreur">{erreur}</Message>}
      {apercu?.ok && (
        <Bouton chargement={enCours} onClick={envoyer} className="self-start">
          <BellRing aria-hidden size={20} />
          {t("envoyer")}
        </Bouton>
      )}
    </Fenetre>
  );
}

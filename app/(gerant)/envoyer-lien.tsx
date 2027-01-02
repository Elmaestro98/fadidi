"use client";

import { useState, useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { preparerLien, type EtatLien } from "./subscribers/lien";

type Props = { clientId: string; nom: string; /** Numéros déjà mis en forme. */ telephone: string; telephone2: string | null };

/** « Envoyer le lien par WhatsApp » : Fadidi écrit le message, le gérant l'envoie (F-13). */
export function EnvoyerLien(props: Props) {
  const t = useTranslations("lienClient");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="discret" onClick={() => setOuverte(true)} className="self-start">
        <MessageCircle aria-hidden size={20} />
        {t("ouvrir")}
      </Bouton>
      {ouverte && <FenetreLien {...props} onFermer={() => setOuverte(false)} />}
    </>
  );
}

function FenetreLien({ clientId, nom, telephone, telephone2, onFermer }: Props & { onFermer: () => void }) {
  const t = useTranslations("lienClient");
  const [etat, setEtat] = useState<EtatLien | null>(null);
  const [enCours, demarrer] = useTransition();
  const preparer = (numero: "telephone" | "telephone2") =>
    demarrer(async () => setEtat(await preparerLien(clientId, numero).catch((): EtatLien => ({ ok: false, message: t("erreurs.erreur") }))));

  return (
    <Fenetre titre={t("titre", { nom })} onFermer={onFermer}>
      {etat && !etat.ok && <Message ton="erreur">{etat.message}</Message>}
      {etat?.ok ? (
        <>
          <p>{t("pret")}</p>
          {/* Un vrai lien, et non une ouverture automatique : les téléphones la bloquent. */}
          <a href={etat.href} target="_blank" rel="noopener noreferrer" onClick={onFermer} className="btn btn-primary self-start btn-lg">
            <MessageCircle aria-hidden size={20} />
            {t("whatsapp")}
          </a>
        </>
      ) : (
        <>
          <p>{t("aide")}</p>
          <div className="flex flex-wrap gap-2">
            <Bouton chargement={enCours} onClick={() => preparer("telephone")}>
              {t("preparer", { telephone })}
            </Bouton>
            {telephone2 && (
              <Bouton variante="discret" disabled={enCours} onClick={() => preparer("telephone2")}>
                {t("preparer", { telephone: telephone2 })}
              </Bouton>
            )}
          </div>
        </>
      )}
    </Fenetre>
  );
}

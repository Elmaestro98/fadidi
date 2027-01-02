"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Message } from "@/components/ui/message";
import type { EtatPause } from "@/lib/abonnements/pause-regles";
import { repondreDemandePause } from "./subscribers/pause";

/** Accepter ou refuser la pause demandée par un client (F-10). */
export function RepondrePause({ clientId, nom }: { clientId: string; nom: string }) {
  const t = useTranslations("pause");
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const repondre = (reponse: "accepter" | "refuser") =>
    demarrer(async () => {
      const resultat = await repondreDemandePause(clientId, reponse).catch((): EtatPause => ({ ok: false, message: t("erreurs.reseau") }));
      setMessage(resultat.ok ? null : (resultat.message ?? null));
    });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Bouton chargement={enCours} onClick={() => repondre("accepter")} aria-label={t("demande.accepterDe", { nom })}>
          <Check aria-hidden size={20} />
          {t("demande.accepter")}
        </Bouton>
        <Bouton variante="discret" disabled={enCours} onClick={() => repondre("refuser")} aria-label={t("demande.refuserDe", { nom })}>
          <X aria-hidden size={20} />
          {t("demande.refuser")}
        </Bouton>
      </div>
      {message && <Message ton="erreur">{message}</Message>}
    </div>
  );
}

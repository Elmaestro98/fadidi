"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { creerQrConnexion, verifierConnexion, type ResultatQr } from "../../actions";

type Etat = { phase: "preparation" | "connecte" | "expire" | "erreur" | "equipe" } | { phase: "qr"; qr: Extract<ResultatQr, { ok: true }> };

const INTERVALLE_MS = 3000;

/** QR de connexion du client, puis confirmation dès qu'il l'a scanné (F-54). */
export function QrConnexion({ abonnementId, nomClient, dejaConnecte }: { abonnementId: string; nomClient: string; dejaConnecte: boolean }) {
  const t = useTranslations("vente.qr");
  const [etat, setEtat] = useState<Etat>({ phase: dejaConnecte ? "connecte" : "preparation" });
  const demarre = useRef(false);

  const demander = useCallback(async () => {
    setEtat({ phase: "preparation" });
    try {
      const resultat = await creerQrConnexion(abonnementId);
      setEtat(resultat.ok ? { phase: "qr", qr: resultat } : { phase: resultat.raison });
    } catch {
      setEtat({ phase: "erreur" });
    }
  }, [abonnementId]);

  useEffect(() => {
    // Un seul code au premier affichage, même si React monte le composant deux fois en développement.
    if (dejaConnecte || demarre.current) return;
    demarre.current = true;
    void demander();
  }, [dejaConnecte, demander]);

  const qr = etat.phase === "qr" ? etat.qr : null;
  useEffect(() => {
    if (!qr) return;
    let actif = true;
    let minuterie: ReturnType<typeof setTimeout>;
    const fin = Date.now() + qr.dureeSecondes * 1000;

    const verifier = async () => {
      // Écran masqué : on n'interroge pas le serveur pour rien.
      const connecte = document.hidden ? false : await verifierConnexion(qr.jetonId).catch(() => false);
      if (!actif) return;
      if (connecte) setEtat({ phase: "connecte" });
      else if (Date.now() >= fin && !document.hidden) setEtat({ phase: "expire" });
      else minuterie = setTimeout(verifier, INTERVALLE_MS);
    };
    minuterie = setTimeout(verifier, INTERVALLE_MS);
    return () => {
      actif = false;
      clearTimeout(minuterie);
    };
  }, [qr]);

  const textes = {
    preparation: { titre: t("titre"), aide: t("aide") },
    qr: { titre: t("titre"), aide: t("aide") },
    connecte: { titre: t("connecte", { nom: nomClient }), aide: t("connecteAide") },
    expire: { titre: t("expire"), aide: t("expireAide") },
    erreur: { titre: t("erreur"), aide: t("erreurAide") },
    equipe: { titre: t("equipe"), aide: t("equipeAide", { nom: nomClient }) },
  }[etat.phase];

  return (
    <Carte grande as="section" className="flex min-w-0 flex-wrap items-center justify-center gap-8">
      {qr && (
        <svg role="img" aria-label={t("image")} viewBox={`0 0 ${qr.image.cote} ${qr.image.cote}`} shapeRendering="crispEdges" className="h-auto w-full max-w-120">
          <path d={qr.image.trace} fill="currentColor" />
        </svg>
      )}
      {etat.phase === "preparation" && (
        <div className="flex aspect-square w-full max-w-120 items-center justify-center rounded-box bg-base-200">
          <span className="loading loading-spinner loading-lg" aria-label={t("preparation")} />
        </div>
      )}
      {etat.phase === "connecte" && <CircleCheck aria-hidden size={120} strokeWidth={1.5} className="text-success" />}

      <div className="flex max-w-90 min-w-0 flex-1 basis-65 flex-col gap-5">
        <div role="status" className="flex flex-col gap-2">
          <h2 className="text-titre">{textes.titre}</h2>
          <p>{textes.aide}</p>
          {qr && <p className="text-petit text-texte-doux">{t("attente")}</p>}
        </div>
        <div className="flex flex-col gap-3">
          {(etat.phase === "expire" || etat.phase === "erreur") && <Bouton onClick={() => void demander()}>{t("nouveau")}</Bouton>}
          <Bouton href="/subscriptions/new" variante={etat.phase === "connecte" || etat.phase === "equipe" ? "principal" : "discret"}>
            {t("nouvelleVente")}
          </Bouton>
          {etat.phase === "connecte" && (
            <Bouton variante="discret" onClick={() => void demander()}>
              {t("nouveau")}
            </Bouton>
          )}
        </div>
      </div>
    </Carte>
  );
}

"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellRing } from "lucide-react";
import { useTranslations } from "next-intl";
import { estRemiseAPlusTard, lireInstallation } from "@/lib/hors-ligne/installation";
import { abonnerPush, desabonnerPush, lireEtatPush, type EtatPush } from "@/lib/hors-ligne/notifications";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";

const PLUS_TARD = "fadidi-notifications-plus-tard";
const DEJA_VU = "fadidi-notifications-verifiees";
const PAUSE_MS = 30 * 24 * 60 * 60_000;

/** Le stockage peut être bloqué par le navigateur : l'invitation revient alors à la prochaine visite. */
function essayerStockage<T>(faire: () => T, sinon: T): T {
  try {
    return faire();
  } catch {
    return sinon;
  }
}

/** L'invitation à installer Fadidi passe d'abord : une seule demande à la fois sur l'accueil. */
const autreInvitation = () => ["bouton", "iphone"].includes(lireInstallation()) && !estRemiseAPlusTard();
const remise = () => essayerStockage(() => Date.now() - Number(localStorage.getItem(PLUS_TARD) ?? 0) < PAUSE_MS, false);

/** Server Actions de l'espace : chacune vérifie elle-même la session et le rôle. */
export type ActionsPush = { activer: (abonnement: unknown) => Promise<void>; desactiver: (endpoint: unknown) => Promise<void>; essayer: () => Promise<boolean> };
type Props = { clePublique: string; espace: "client" | "gerant"; actions: ActionsPush; /** Réglage complet ; sinon, simple invitation sur l'accueil. */ permanente: boolean };

export function CarteNotifications({ clePublique, espace, actions, permanente }: Props) {
  const t = useTranslations("notifications.carte");
  const [etat, setEtat] = useState<EtatPush | "cachee" | null>(null);
  const [message, setMessage] = useState<{ ton: "info" | "succes" | "erreur"; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    let abandon = false;
    void lireEtatPush()
      .then(({ etat, abonnement }) => {
        if (abandon) return;
        setEtat(!permanente && (etat !== "inactif" || remise() || autreInvitation()) ? "cachee" : etat);
        // Une fois par ouverture : le serveur a pu perdre ce téléphone, ou un autre compte s'en est servi.
        if (abonnement && !essayerStockage(() => sessionStorage.getItem(DEJA_VU), "1")) {
          essayerStockage(() => sessionStorage.setItem(DEJA_VU, "1"), undefined);
          void actions.activer(abonnement).catch(() => undefined);
        }
      })
      .catch(() => undefined);
    return () => {
      abandon = true;
    };
  }, [permanente, actions]);

  if (etat === null || etat === "cachee") return null;
  if (etat === "indisponible") return permanente ? <p className="px-2 text-petit text-texte-doux">{t("indisponible")}</p> : null;

  const agir = (faire: () => Promise<void>) =>
    demarrer(async () => {
      setMessage(null);
      await faire().catch(() => setMessage({ ton: "erreur", texte: t("reseau") }));
    });
  const activer = () =>
    agir(async () => {
      const abonnement = await abonnerPush(clePublique);
      if (!abonnement) return setEtat((await lireEtatPush()).etat);
      try {
        await actions.activer(abonnement);
      } catch (erreur) {
        // Le serveur ne connaît pas ce téléphone : ne pas laisser croire que c'est activé.
        await desabonnerPush();
        throw erreur;
      }
      setEtat("actif");
      setMessage({ ton: "succes", texte: t("activees") });
    });
  const desactiver = () =>
    agir(async () => {
      const endpoint = await desabonnerPush();
      setEtat("inactif");
      if (endpoint) await actions.desactiver(endpoint);
    });
  const essayer = () => agir(async () => setMessage((await actions.essayer()) ? { ton: "info", texte: t("essaiEnvoye") } : { ton: "erreur", texte: t("essaiImpossible") }));
  const plusTard = () => {
    essayerStockage(() => localStorage.setItem(PLUS_TARD, String(Date.now())), undefined);
    setEtat("cachee");
  };

  return (
    <Carte grande as="section" className="flex animate-apparaitre flex-col gap-4">
      <TitreSection icone={etat === "actif" ? <BellRing size={20} /> : <Bell size={20} />} titre={t(`titre.${espace}`)} aide={t(`aide.${espace}`)} action={etat === "actif" ? <Badge ton="succes">{t("actives")}</Badge> : undefined} />
      {etat === "refuse" && <Message>{t("refusees")}</Message>}
      {message && <Message ton={message.ton}>{message.texte}</Message>}
      {etat !== "refuse" && (
        <div className="flex flex-wrap gap-2">
          {etat === "inactif" ? (
            <Bouton chargement={enCours} onClick={activer}>
              <Bell aria-hidden size={18} />
              {t("activer")}
            </Bouton>
          ) : (
            permanente && (
              <>
                <Bouton variante="discret" chargement={enCours} onClick={essayer}>
                  {t("essayer")}
                </Bouton>
                <Bouton variante="discret" disabled={enCours} onClick={desactiver}>
                  {t("desactiver")}
                </Bouton>
              </>
            )
          )}
          {!permanente && etat === "inactif" && (
            <Bouton variante="discret" onClick={plusTard}>
              {t("plusTard")}
            </Bouton>
          )}
        </div>
      )}
    </Carte>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2, Undo2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { ajouterAbonne, modifierAbonne, remettreAbonne, retirerAbonne, type EtatAbonne } from "./gestion";

/** Lance une action, garde son refus à l'écran et prévient quand elle a réussi. */
function useAction(reussi: (resultat: EtatAbonne) => void) {
  const t = useTranslations("abonne");
  const [etat, setEtat] = useState<EtatAbonne | null>(null);
  const [enCours, demarrer] = useTransition();
  const lancer = (action: () => Promise<EtatAbonne>) =>
    demarrer(async () => {
      const resultat = await action().catch((): EtatAbonne => ({ ok: false, message: t("erreurs.reseau") }));
      if (resultat.ok) reussi(resultat);
      else setEtat(resultat);
    });
  return { etat, enCours, lancer };
}

type Client = { id: string; nom: string; telephone: string; telephone2: string };

/** « Ajouter un abonné » : nom et numéro, sans vente. */
export function AjouterAbonne() {
  const t = useTranslations("abonne");
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton onClick={() => setOuverte(true)}>
        <UserPlus aria-hidden size={20} />
        {t("ajouter")}
      </Bouton>
      {ouverte && <FenetreAjout onFermer={() => setOuverte(false)} />}
    </>
  );
}

function FenetreAjout({ onFermer }: { onFermer: () => void }) {
  const t = useTranslations("abonne");
  const router = useRouter();
  const { etat, enCours, lancer } = useAction(({ id }) => {
    onFermer();
    router.push(`/subscribers/${id}`);
  });
  return (
    <Fenetre titre={t("ajouter")} onFermer={onFermer}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          lancer(() => ajouterAbonne(donnees));
        }}
      >
        {etat?.message && <Message ton={etat.aConfirmer ? "info" : "erreur"}>{etat.message}</Message>}
        <p className="text-petit text-texte-doux">{t("ajouterAide")}</p>
        <Champ id="ajout-nom" nom="nom" label={t("nom")} erreur={etat?.erreurs?.nom} maxLength={80} autoComplete="off" />
        <Champ id="ajout-telephone" nom="telephone" type="tel" inputMode="tel" label={t("telephone")} erreur={etat?.erreurs?.telephone} autoComplete="off" />
        {etat?.aConfirmer && <input type="hidden" name="numeroConfirme" value={etat.aConfirmer} />}
        <Bouton type="submit" chargement={enCours}>
          {t(etat?.aConfirmer ? "confirmer.bouton" : "enregistrer")}
        </Bouton>
      </form>
    </Fenetre>
  );
}

/** Modifier et retirer un abonné, au bout de sa ligne ; pour un client retiré, le remettre. */
export function ActionsAbonne({ client, retire }: { client: Client; retire: boolean }) {
  const t = useTranslations("abonne");
  const [ouverte, setOuverte] = useState<"modifier" | "retirer" | "remettre" | null>(null);
  const fermer = () => setOuverte(null);
  return (
    <div className="flex shrink-0 justify-end gap-1 bureau:w-25">
      {retire ? (
        <button type="button" onClick={() => setOuverte("remettre")} aria-label={t("remettreDe", { nom: client.nom })} title={t("remettre")} className="btn btn-ghost btn-square">
          <Undo2 aria-hidden size={20} />
        </button>
      ) : (
        <>
          <button type="button" onClick={() => setOuverte("modifier")} aria-label={t("modifierDe", { nom: client.nom })} title={t("modifier")} className="btn btn-ghost btn-square">
            <Pencil aria-hidden size={20} />
          </button>
          <button type="button" onClick={() => setOuverte("retirer")} aria-label={t("retirerDe", { nom: client.nom })} title={t("retirer")} className="btn btn-ghost btn-square">
            <Trash2 aria-hidden size={20} />
          </button>
        </>
      )}
      {ouverte === "modifier" && <FenetreModification client={client} onFermer={fermer} />}
      {ouverte === "retirer" && <FenetreConfirmation titre={t("retirerDe", { nom: client.nom })} aide={t("retirerAide")} bouton={t("retirer")} danger action={() => retirerAbonne(client.id)} onFermer={fermer} />}
      {ouverte === "remettre" && <FenetreConfirmation titre={t("remettreDe", { nom: client.nom })} aide={t("remettreAide")} bouton={t("remettre")} action={() => remettreAbonne(client.id)} onFermer={fermer} />}
    </div>
  );
}

function FenetreModification({ client, onFermer }: { client: Client; onFermer: () => void }) {
  const t = useTranslations("abonne");
  const { etat, enCours, lancer } = useAction(onFermer);
  return (
    <Fenetre titre={t("modifierDe", { nom: client.nom })} onFermer={onFermer}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          lancer(() => modifierAbonne(client.id, donnees));
        }}
      >
        {etat?.message && <Message ton="erreur">{etat.message}</Message>}
        <p className="text-petit text-texte-doux">{t("modifierAide")}</p>
        <Champ id={`nom-${client.id}`} nom="nom" label={t("nom")} defaultValue={client.nom} erreur={etat?.erreurs?.nom} maxLength={80} autoComplete="off" />
        <Champ id={`tel-${client.id}`} nom="telephone" type="tel" inputMode="tel" label={t("telephone")} defaultValue={client.telephone} erreur={etat?.erreurs?.telephone} autoComplete="off" />
        <Champ id={`tel2-${client.id}`} nom="telephone2" type="tel" inputMode="tel" label={t("telephone2")} defaultValue={client.telephone2} erreur={etat?.erreurs?.telephone2} autoComplete="off" />
        <Bouton type="submit" chargement={enCours}>
          {t("enregistrer")}
        </Bouton>
      </form>
    </Fenetre>
  );
}

type ConfirmationProps = { titre: string; aide: string; bouton: string; danger?: boolean; action: () => Promise<EtatAbonne>; onFermer: () => void };

function FenetreConfirmation({ titre, aide, bouton, danger = false, action, onFermer }: ConfirmationProps) {
  const t = useTranslations("abonne");
  const { etat, enCours, lancer } = useAction(onFermer);
  return (
    <Fenetre titre={titre} onFermer={onFermer}>
      {etat?.message && <Message ton="erreur">{etat.message}</Message>}
      <p>{aide}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Bouton variante="discret" onClick={onFermer}>
          {t("fermer")}
        </Bouton>
        <Bouton variante={danger ? "danger" : "principal"} chargement={enCours} onClick={() => lancer(action)}>
          {bouton}
        </Bouton>
      </div>
    </Fenetre>
  );
}

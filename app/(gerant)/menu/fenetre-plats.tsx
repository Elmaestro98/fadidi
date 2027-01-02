"use client";

import { useState, useTransition } from "react";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Creneau } from "@prisma/client";
import { contient } from "@/lib/abonnements/recherche";
import { Bouton } from "@/components/ui/bouton";
import { CartePlat } from "@/components/ui/carte-plat";
import { Champ } from "@/components/ui/champ";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { sauverMenu, type EtatMenu } from "./actions";
import { FormulairePlat } from "./formulaire-plat";
import type { PlatLu } from "./service-menu";

type Props = {
  titre: string;
  jour: string;
  creneau: Creneau;
  plats: PlatLu[];
  auMenu: { platId: string; choix: number }[];
  photosActives: boolean;
  onFermer: () => void;
  onEnregistre: (etat: EtatMenu) => void;
};

/** À partir de ce nombre de plats, un champ de recherche apparaît. */
const RECHERCHE_DES = 7;

/** Choix des plats d'un service, en photos. Un plat qui manque se crée ici, et il est aussitôt coché. */
export function FenetrePlats({ titre, jour, creneau, plats, auMenu, photosActives, onFermer, onEnregistre }: Props) {
  const t = useTranslations("menu.selection");
  const [coches, setCoches] = useState(() => new Set(auMenu.map((p) => p.platId)));
  const [recherche, setRecherche] = useState("");
  const [creation, setCreation] = useState(plats.length === 0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  // Un plat retiré de la liste pendant la saisie ne doit pas bloquer l'enregistrement.
  const choisis = plats.filter((p) => coches.has(p.id)).map((p) => p.id);
  const modifie = choisis.length !== auMenu.length || auMenu.some((p) => !coches.has(p.platId));
  const choixPerdus = auMenu.filter((p) => !coches.has(p.platId)).reduce((n, p) => n + p.choix, 0);
  const visibles = plats.filter((p) => contient(p.nom, recherche));

  const basculer = (id: string) => {
    setErreur(null);
    setCoches((avant) => {
      const apres = new Set(avant);
      if (!apres.delete(id)) apres.add(id);
      return apres;
    });
  };

  if (creation) {
    return (
      <Fenetre key="creation" titre={t("nouveauPlat")} onFermer={onFermer}>
        {plats.length > 0 && (
          <Bouton variante="discret" className="self-start" onClick={() => setCreation(false)}>
            <ArrowLeft aria-hidden size={18} />
            {t("retour")}
          </Bouton>
        )}
        <FormulairePlat
          photosActives={photosActives}
          onEnregistre={(id) => {
            setCoches((avant) => new Set([...avant, id]));
            setRecherche("");
            setCreation(false);
          }}
        />
      </Fenetre>
    );
  }

  return (
    <Fenetre key="choix" titre={titre} large onFermer={onFermer}>
      <div className="flex flex-wrap items-end gap-3">
        {plats.length >= RECHERCHE_DES && (
          <Champ nom="recherche-plat" type="search" label={t("recherche")} value={recherche} onChange={(e) => setRecherche(e.target.value)} autoComplete="off" className="min-w-0 flex-1 basis-60" />
        )}
        <Bouton variante="discret" onClick={() => setCreation(true)}>
          <Plus aria-hidden size={20} />
          {t("nouveauPlat")}
        </Bouton>
      </div>

      {visibles.length === 0 ? (
        <p className="text-texte-doux">{t("aucunResultat")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 bureau:grid-cols-4">
          {visibles.map((p) => (
            <li key={p.id} className="flex">
              <label className="relative flex w-full cursor-pointer rounded-box border-3 border-transparent bg-base-100 transition-colors has-checked:border-primary has-checked:bg-base-200 has-focus-visible:outline-3 has-focus-visible:outline-offset-2">
                <input type="checkbox" checked={coches.has(p.id)} onChange={() => basculer(p.id)} className="sr-only" />
                <CartePlat plat={p} className="" />
                {coches.has(p.id) && (
                  <span aria-hidden className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full bg-primary text-primary-content">
                    <Check size={20} strokeWidth={3} />
                  </span>
                )}
              </label>
            </li>
          ))}
        </ul>
      )}

      {/* Toujours visible, même quand la liste défile. */}
      <div className="sticky bottom-0 z-10 -mx-6 mt-auto -mb-6 flex flex-col gap-3 border-t border-ligne bg-surface px-6 py-4">
        {choixPerdus > 0 && <Message>{t("choixPerdus", { n: choixPerdus })}</Message>}
        {erreur && <Message ton="erreur">{erreur}</Message>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="font-semibold">
            {t("compte", { n: choisis.length })}
          </p>
          <Bouton
            chargement={enCours}
            disabled={!modifie}
            onClick={() =>
              demarrer(async () => {
                const etat = await sauverMenu(jour, creneau, choisis).catch(() => null);
                if (etat?.ok) onEnregistre(etat);
                else setErreur(etat?.message ?? t("reseau"));
              })
            }
          >
            {t(choisis.length === 0 && auMenu.length > 0 ? "retirerMenu" : "enregistrer")}
          </Bouton>
        </div>
      </div>
    </Fenetre>
  );
}

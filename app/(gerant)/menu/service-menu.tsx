"use client";

import { useState, useTransition } from "react";
import { BellRing, CircleCheck, CirclePlus, CopyPlus, History, ImageDown, Pencil, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Creneau } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { CartePlat } from "@/components/ui/carte-plat";
import { Message } from "@/components/ui/message";
import { changerEpuise, sauverMenu, type EtatMenu } from "./actions";
import { FenetreAnnonce } from "./fenetre-annonce";
import { FenetreAffiche, type InfosAffiche } from "./fenetre-affiche";
import { FenetreCopie, type Cible } from "./fenetre-copie";
import { FenetrePlats } from "./fenetre-plats";

export type PlatLu = { id: string; nom: string; description: string | null; photoCle: string | null };

type Props = {
  jour: string;
  creneau: Creneau;
  /** « Midi, jeudi 31 décembre » : titre des fenêtres. */
  titre: string;
  plats: PlatLu[];
  /** Plats déjà enregistrés pour ce service ; `id` est celui de la ligne du menu. */
  auMenu: { id: string; platId: string; epuise: boolean; /** Clients qui ont choisi ce plat. */ choix: number }[];
  /** Dernier menu de ce service, à reprendre en un geste. */
  precedents: string[];
  /** « Épuisé » ne concerne que le service du jour. */
  estAujourdhui: boolean;
  photosActives: boolean;
  /** Autres services où copier ce menu. */
  cibles: Cible[];
  affiche: InfosAffiche;
  /** Notification aux abonnés : `faiteLe` si elle est déjà partie. Null : jour trop lointain, ou notifications non réglées. */
  annonce: { faiteLe: string | null } | null;
};

/** Menu d'un service : les plats en photos, ou de quoi le préparer en un geste s'il est vide. */
export function ServiceMenu({ jour, creneau, titre, plats, auMenu, precedents, estAujourdhui, photosActives, cibles, affiche, annonce }: Props) {
  const t = useTranslations("menu.service");
  const [ouverte, setOuverte] = useState<"plats" | "copie" | "affiche" | "annonce" | null>(null);
  const [etat, setEtat] = useState<EtatMenu>(null);
  const [enCours, demarrer] = useTransition();
  const [epuisement, demarrerEpuise] = useTransition();

  // Ce qui reste à servir d'abord, les plats épuisés à la fin.
  const lignes = auMenu
    .flatMap((l) => {
      const plat = plats.find((p) => p.id === l.platId);
      return plat ? [{ ...l, plat }] : [];
    })
    .sort((a, b) => Number(a.epuise) - Number(b.epuise));
  /** Un plat épuisé n'est pas annoncé. */
  const disponibles = lignes.filter((l) => !l.epuise).map((l) => l.plat);
  const repris = precedents.flatMap((id) => plats.find((p) => p.id === id)?.nom ?? []);
  const finir = (resultat: EtatMenu) => {
    setOuverte(null);
    setEtat(resultat);
  };

  return (
    <>
      {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}

      {lignes.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-box border border-dashed border-texte-doux p-5">
          <p className="text-texte-doux">{t(plats.length === 0 ? "premier" : "aucun")}</p>
          <div className="flex flex-wrap gap-2">
            <Bouton onClick={() => setOuverte("plats")}>
              <CirclePlus aria-hidden size={20} />
              {t(plats.length === 0 ? "creerPremier" : "choisirPlats")}
            </Bouton>
            {repris.length > 0 && (
              <Bouton variante="discret" chargement={enCours} onClick={() => demarrer(async () => setEtat(await sauverMenu(jour, creneau, precedents).catch(() => ({ ok: false, message: t("reseau") }))))}>
                <History aria-hidden size={20} />
                {t("reprendre")}
              </Bouton>
            )}
          </div>
          {repris.length > 0 && <p className="text-petit break-words text-texte-doux">{t("reprendreDetail", { plats: repris.join(", ") })}</p>}
        </div>
      ) : (
        <>
          <ul className={`grid gap-3 ${lignes.length === 1 ? "sm:max-w-sm" : "grid-cols-2"}`}>
            {lignes.map((l) => (
              <li key={l.id} className="flex min-w-0">
                <CartePlat
                  plat={l.plat}
                  grande={lignes.length === 1}
                  epuise={l.epuise}
                  className="bg-base-100"
                  badges={
                    (l.epuise || l.choix > 0) && (
                      <>
                        {l.epuise && <Badge ton="erreur">{t("epuise")}</Badge>}
                        {l.choix > 0 && (
                          <Badge ton="ambre" icone={<Users aria-hidden size={14} />}>
                            {t("choix", { n: l.choix })}
                          </Badge>
                        )}
                      </>
                    )
                  }
                >
                  {estAujourdhui && (
                    <Bouton
                      variante="discret"
                      pleineLargeur
                      disabled={epuisement}
                      aria-label={t(l.epuise ? "remettrePour" : "epuiserPour", { nom: l.plat.nom })}
                      onClick={() => demarrerEpuise(() => changerEpuise(l.id, !l.epuise))}
                    >
                      {t(l.epuise ? "remettre" : "epuiser")}
                    </Bouton>
                  )}
                </CartePlat>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {disponibles.length > 0 && (
              <Bouton onClick={() => setOuverte("affiche")}>
                <ImageDown aria-hidden size={20} />
                {t("partager")}
              </Bouton>
            )}
            {annonce && !annonce.faiteLe && disponibles.length > 0 && (
              <Bouton variante="secondaire" onClick={() => setOuverte("annonce")}>
                <BellRing aria-hidden size={20} />
                {t("prevenir")}
              </Bouton>
            )}
            <Bouton variante="discret" onClick={() => setOuverte("plats")}>
              <Pencil aria-hidden size={18} />
              {t("modifier")}
            </Bouton>
            <Bouton variante="discret" onClick={() => setOuverte("copie")}>
              <CopyPlus aria-hidden size={18} />
              {t("copier")}
            </Bouton>
          </div>
        </>
      )}

      {annonce?.faiteLe && lignes.length > 0 && (
        <p className="flex items-center gap-2 text-petit font-semibold">
          <CircleCheck aria-hidden size={18} className="shrink-0" />
          {t("prevenus", { quand: annonce.faiteLe })}
        </p>
      )}

      {ouverte === "plats" && (
        <FenetrePlats titre={titre} jour={jour} creneau={creneau} plats={plats} auMenu={auMenu} photosActives={photosActives} onFermer={() => setOuverte(null)} onEnregistre={finir} />
      )}
      {ouverte === "affiche" && disponibles.length > 0 && <FenetreAffiche infos={affiche} plats={disponibles} onFermer={() => setOuverte(null)} />}
      {ouverte === "annonce" && <FenetreAnnonce jour={jour} creneau={creneau} onFermer={() => setOuverte(null)} onEnvoye={finir} />}
      {ouverte === "copie" && <FenetreCopie titre={titre} jour={jour} creneau={creneau} cibles={cibles} onFermer={() => setOuverte(null)} onCopie={finir} />}
    </>
  );
}

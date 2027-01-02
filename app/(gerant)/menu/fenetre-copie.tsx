"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import type { Creneau } from "@prisma/client";
import { Bouton } from "@/components/ui/bouton";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { copierVers, type EtatMenu } from "./actions";

/** Un autre service de la semaine. Seul un service encore vide peut recevoir la copie. */
export type Cible = { jour: string; nomJour: string; creneau: Creneau; nomService: string; etat: "vide" | "pret" | "ferme" };

type Props = { titre: string; jour: string; creneau: Creneau; cibles: Cible[]; onFermer: () => void; onCopie: (etat: EtatMenu) => void };

const cle = (c: Pick<Cible, "jour" | "creneau">) => `${c.jour}|${c.creneau}`;

/** Copie le menu d'un service vers d'autres jours, sans jamais remplacer un menu déjà prêt. */
export function FenetreCopie({ titre, jour, creneau, cibles, onFermer, onCopie }: Props) {
  const t = useTranslations("menu.copie");
  const tMenu = useTranslations("menu");
  const [coches, setCoches] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const autres = cibles.filter((c) => cle(c) !== cle({ jour, creneau }));
  const memeService = autres.filter((c) => c.creneau === creneau && c.etat === "vide").map(cle);
  const jours = [...new Map(autres.map((c) => [c.jour, c.nomJour]))];

  return (
    <Fenetre titre={t("titre", { service: titre })} onFermer={onFermer}>
      <p className="text-texte-doux">{t("aide")}</p>
      {memeService.length > 1 && (
        <Bouton variante="discret" className="self-start" onClick={() => setCoches(memeService)}>
          {t("tous", { service: tMenu(`creneaux.${creneau}`).toLowerCase(), n: memeService.length })}
        </Bouton>
      )}
      <ul className="flex flex-col divide-y divide-ligne">
        {jours.map(([j, nomJour]) => (
          <li key={j} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
            <span className="font-semibold first-letter:uppercase">{nomJour}</span>
            <span className="flex flex-wrap gap-2">
              {autres
                .filter((c) => c.jour === j)
                .map((c) => (
                  <label key={c.creneau} className={`flex min-h-11 items-center gap-2 rounded-field px-3 ${c.etat === "vide" ? "cursor-pointer bg-base-200" : "text-texte-doux"}`}>
                    <input
                      type="checkbox"
                      disabled={c.etat !== "vide"}
                      checked={coches.includes(cle(c))}
                      onChange={(e) => setCoches((avant) => (e.target.checked ? [...avant, cle(c)] : avant.filter((x) => x !== cle(c))))}
                      className="checkbox checkbox-primary"
                    />
                    {c.nomService}
                    {c.etat !== "vide" && <span className="text-petit">({t(c.etat)})</span>}
                  </label>
                ))}
            </span>
          </li>
        ))}
      </ul>
      {erreur && <Message ton="erreur">{erreur}</Message>}
      <div className="flex flex-wrap justify-end gap-2">
        <Bouton variante="discret" onClick={onFermer}>
          {t("fermer")}
        </Bouton>
        <Bouton
          chargement={enCours}
          disabled={coches.length === 0}
          onClick={() =>
            demarrer(async () => {
              const demandes = autres.filter((c) => coches.includes(cle(c))).map((c) => ({ jour: c.jour, creneau: c.creneau }));
              const etat = await copierVers({ jour, creneau }, demandes).catch(() => null);
              if (etat?.ok) onCopie(etat);
              else setErreur(etat?.message ?? t("reseau"));
            })
          }
        >
          {t("copier", { n: coches.length })}
        </Bouton>
      </div>
    </Fenetre>
  );
}

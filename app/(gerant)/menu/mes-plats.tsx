"use client";

import { useState, useTransition } from "react";
import { Camera, Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { contient } from "@/lib/abonnements/recherche";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { CartePlat } from "@/components/ui/carte-plat";
import { Champ } from "@/components/ui/champ";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { oterPlat } from "./actions";
import { FormulairePlat } from "./formulaire-plat";
import type { PlatLu } from "./service-menu";

/** Tous les plats du restaurant, en photos : ajouter, corriger, retirer. */
export function MesPlats({ plats, photosActives }: { plats: PlatLu[]; photosActives: boolean }) {
  const t = useTranslations("menu.plats");
  const [recherche, setRecherche] = useState("");
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [retrait, demarrerRetrait] = useTransition();
  const plat = plats.find((p) => p.id === ouverte);
  const visibles = plats.filter((p) => contient(p.nom, recherche));
  const ouvrir = (quoi: string) => {
    setMessage(null);
    setOuverte(quoi);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        {plats.length > 0 && <Champ nom="recherche" type="search" label={t("recherche")} value={recherche} onChange={(e) => setRecherche(e.target.value)} autoComplete="off" className="w-full sm:w-80" />}
        <Bouton onClick={() => ouvrir("nouveau")}>
          <Plus aria-hidden size={20} />
          {t("nouveau")}
        </Bouton>
      </div>
      {message && <Message ton={message.ok ? "succes" : "erreur"}>{message.texte}</Message>}

      {visibles.length === 0 ? (
        <p className="text-texte-doux">{t(plats.length === 0 ? "aide" : "aucunResultat")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {visibles.map((p) => (
            <li key={p.id} className="flex">
              <button
                type="button"
                onClick={() => ouvrir(p.id)}
                aria-label={t("modifierPlat", { nom: p.nom })}
                className="flex w-full cursor-pointer rounded-box transition-transform hover:-translate-y-0.5 motion-reduce:transform-none"
              >
                <CartePlat
                  plat={p}
                  badges={
                    photosActives &&
                    !p.photoCle && (
                      <Badge ton="ambre" icone={<Camera aria-hidden size={14} />}>
                        {t("sansPhoto")}
                      </Badge>
                    )
                  }
                  icone={<Pencil aria-hidden size={16} className="mt-1 shrink-0 text-texte-doux" />}
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {(ouverte === "nouveau" || plat) && (
        <Fenetre key={ouverte} titre={plat ? plat.nom : t("nouveau")} onFermer={() => setOuverte(null)}>
          <FormulairePlat
            plat={plat}
            photosActives={photosActives}
            onEnregistre={(_, texte) => {
              setOuverte(null);
              setMessage({ ok: true, texte });
            }}
          />
          {plat && (
            <div className="flex flex-col items-start gap-2 border-t border-ligne pt-4">
              <p className="text-petit text-texte-doux">{t("retirerAide")}</p>
              <Bouton
                variante="danger"
                chargement={retrait}
                onClick={() =>
                  demarrerRetrait(async () => {
                    const ok = await oterPlat(plat.id).then(
                      () => true,
                      () => false,
                    );
                    setOuverte(null);
                    setMessage({ ok, texte: ok ? t("retire", { nom: plat.nom }) : t("reseau") });
                  })
                }
              >
                {t("retirer")}
              </Bouton>
            </div>
          )}
        </Fenetre>
      )}
    </>
  );
}

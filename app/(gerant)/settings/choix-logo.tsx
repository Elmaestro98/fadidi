"use client";

import { useState, useTransition } from "react";
import { ImagePlus, Store, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { LogoRestaurant } from "@/components/ui/logo-restaurant";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";
import { preparerLogo } from "@/lib/photos/preparer";
import { envoyerLogo, retirerLogo, type EtatLogo } from "./logo";

/** Ajouter, changer ou retirer le logo du restaurant. Envoyé dès qu'il est choisi (F-47). */
export function ChoixLogo({ logo }: { logo: string | null }) {
  const t = useTranslations("reglages.logo");
  const [etat, setEtat] = useState<EtatLogo>(null);
  const [enCours, demarrer] = useTransition();
  const echec = (): EtatLogo => ({ ok: false, message: t("echec") });

  const envoyer = (fichier: File | undefined) => {
    if (!fichier) return;
    demarrer(async () => {
      const prepare = await preparerLogo(fichier);
      if (!prepare) return setEtat({ ok: false, message: t("illisible") });
      const donnees = new FormData();
      donnees.set("logo", prepare, "logo.jpg");
      setEtat(await envoyerLogo(donnees).catch(echec));
    });
  };

  return (
    <Carte grande as="section" className="flex max-w-4xl flex-col gap-4">
      <TitreSection icone={<Store size={20} />} titre={t("titre")} aide={t("aide")} />
      <div className="flex flex-wrap items-center gap-4">
        <LogoRestaurant logo={logo} taille="grande" />
        <div className="flex flex-wrap gap-2">
          <label className={`btn has-focus-visible:outline-3 ${logo ? "btn-ghost" : "btn-primary"}`} aria-busy={enCours}>
            {enCours ? <span className="loading loading-spinner loading-sm" /> : <ImagePlus aria-hidden size={20} />}
            {t(logo ? "changer" : "ajouter")}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={enCours}
              onChange={(e) => {
                envoyer(e.target.files?.[0]);
                // Vidé pour pouvoir choisir de nouveau le même fichier.
                e.target.value = "";
              }}
            />
          </label>
          {logo && (
            <Bouton variante="discret" disabled={enCours} onClick={() => demarrer(async () => setEtat(await retirerLogo().catch(echec)))}>
              <Trash2 aria-hidden size={20} />
              {t("retirer")}
            </Bouton>
          )}
        </div>
      </div>
      <p className="text-petit text-texte-doux">{t("conseil")}</p>
      {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
    </Carte>
  );
}

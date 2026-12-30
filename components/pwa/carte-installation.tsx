"use client";

import { useSyncExternalStore } from "react";
import { Download, EllipsisVertical, Share, Smartphone, SquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { estRemiseAPlusTard, installer, lireInstallation, remettreAPlusTard, suivreInstallation, type Installation } from "@/lib/hors-ligne/installation";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { TitreSection } from "@/components/ui/titre-section";

/** `permanente` : toujours visible tant que l'application n'est pas installée ; sinon, simple invitation. */
export function CarteInstallation({ permanente }: { permanente: boolean }) {
  const t = useTranslations("installation");
  const lire = (): Installation => {
    const moyen = lireInstallation();
    // Invitation : seulement si l'on sait guider la personne, et si elle n'a pas dit « plus tard ».
    return !permanente && (moyen === "menu" || estRemiseAPlusTard()) ? "aucune" : moyen;
  };
  const moyen = useSyncExternalStore(suivreInstallation, lire, () => "inconnue" as const);
  if (moyen === "aucune" || moyen === "inconnue") return null;

  return (
    <Carte grande as="section" className="flex animate-apparaitre flex-col gap-4">
      <TitreSection icone={<Smartphone size={20} />} titre={t("titre")} aide={t("aide")} />
      {moyen === "iphone" && (
        <>
          <ol className="flex flex-col gap-3">
            <Etape icone={<Share size={20} />} texte={t("iphone.partager")} />
            <Etape icone={<SquarePlus size={20} />} texte={t("iphone.ajouter")} />
            <Etape icone={<Smartphone size={20} />} texte={t("iphone.ouvrir")} />
          </ol>
          <p className="text-petit text-texte-doux">{t("iphone.connexion")}</p>
        </>
      )}
      {moyen === "menu" && (
        <ol className="flex flex-col gap-3">
          <Etape icone={<EllipsisVertical size={20} />} texte={t("menu.ouvrir")} />
          <Etape icone={<Download size={20} />} texte={t("menu.installer")} />
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        {moyen === "bouton" && (
          <Bouton onClick={() => void installer()}>
            <Download aria-hidden size={18} />
            {t("installer")}
          </Bouton>
        )}
        {!permanente && (
          <Bouton variante="discret" onClick={remettreAPlusTard}>
            {t("plusTard")}
          </Bouton>
        )}
      </div>
    </Carte>
  );
}

function Etape({ icone, texte }: { icone: React.ReactNode; texte: string }) {
  return (
    <li className="flex items-center gap-3">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-field bg-base-200">
        {icone}
      </span>
      <span>{texte}</span>
    </li>
  );
}

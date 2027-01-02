"use client";

import { useState } from "react";
import { Download, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Message } from "@/components/ui/message";

type Props = {
  /** Null tant que l'image n'est pas prête. `adresse` : pour le téléchargement. */
  image: { fichier: File; adresse: string } | null;
  legende: string;
  /** Appelé quand le gérant partage ou télécharge. */
  onUtiliser?: () => void;
};

/** Partager une image du menu vers WhatsApp en un geste, ou la télécharger (F-52). */
export function BoutonsPartage({ image, legende, onUtiliser }: Props) {
  const t = useTranslations("menu.affiche");
  const [message, setMessage] = useState<{ ton: "info" | "erreur"; texte: string } | null>(null);

  const telecharger = () => {
    if (!image) return;
    const lien = document.createElement("a");
    lien.href = image.adresse;
    lien.download = image.fichier.name;
    lien.click();
    setMessage({ ton: "info", texte: t("telecharge") });
    onUtiliser?.();
  };
  const partager = async () => {
    if (!image) return;
    if (!navigator.canShare?.({ files: [image.fichier] })) return telecharger();
    // D'abord le partage : les téléphones ne l'acceptent que juste après l'appui.
    const partage = navigator.share({ files: [image.fichier], text: legende.trim() || undefined });
    onUtiliser?.();
    try {
      await partage;
    } catch (erreur) {
      // Fermer le menu de partage n'est pas une erreur.
      if (!(erreur instanceof DOMException && erreur.name === "AbortError")) setMessage({ ton: "erreur", texte: t("partageImpossible") });
    }
  };

  return (
    <>
      {message && <Message ton={message.ton}>{message.texte}</Message>}
      <div className="flex w-full flex-wrap gap-2">
        <Bouton onClick={() => void partager()} disabled={!image}>
          <Share2 aria-hidden size={20} />
          {t("partager")}
        </Bouton>
        <Bouton variante="discret" onClick={telecharger} disabled={!image}>
          <Download aria-hidden size={20} />
          {t("telecharger")}
        </Bouton>
      </div>
    </>
  );
}

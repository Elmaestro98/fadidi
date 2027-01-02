"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Download, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FORMATS, MODELES, type FormatAffiche, type ModeleAffiche } from "@/lib/menu/affiche";
import type { ImageQr } from "@/lib/qr/image";
import { Bouton } from "@/components/ui/bouton";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { Segments } from "@/components/ui/segments";
import { Selection } from "@/components/ui/selection";
import { ZoneTexte } from "@/components/ui/zone-texte";
import { dessinerAffiche, type PlatAffiche } from "./dessiner-affiche";

/** Ce que l'image dit du restaurant et du service. */
export type InfosAffiche = {
  restaurant: string;
  adresse: string | null;
  couleurs: { principale: string; secondaire: string };
  /** Page publique du restaurant ; null si elle n'est pas en ligne. */
  invitation: { lien: string; lisible: string; qr: ImageQr } | null;
  /** « Jeudi 31 décembre ». */
  jour: string;
  /** « Midi, 12:00 à 15:00 ». */
  service: string;
  /** Nom du fichier téléchargé, sans extension. */
  fichier: string;
};

type Props = { infos: InfosAffiche; plats: PlatAffiche[]; onFermer: () => void };
type Rendu = { cle: string; fichier: File; adresse: string } | { cle: string; echec: true };

/** Image du menu à publier : modèle, format, aperçu fidèle, puis partage vers WhatsApp en un geste (F-52). */
export function FenetreAffiche({ onFermer, ...props }: Props) {
  const t = useTranslations("menu.affiche");
  // Figés à l'ouverture : la page se met à jour toute seule, et l'image ne doit pas changer au moment du partage.
  const [{ infos, plats }] = useState(props);
  const [modele, setModele] = useState<ModeleAffiche>(!plats.some((p) => p.photoCle) ? "liste" : plats.length === 1 ? "vedette" : "photos");
  const [format, setFormat] = useState<FormatAffiche>("statut");
  const [vedette, setVedette] = useState((plats.find((p) => p.photoCle) ?? plats[0]).id);
  const [legende, setLegende] = useState(() => t(infos.invitation ? "legendeAvecLien" : "legendeProposee", { lien: infos.invitation?.lien ?? "", restaurant: infos.restaurant, jour: infos.jour, service: infos.service, plats: plats.map((p) => `• ${p.nom}`).join("\n") }));
  const [rendu, setRendu] = useState<Rendu | null>(null);
  const [message, setMessage] = useState<{ ton: "info" | "erreur"; texte: string } | null>(null);
  const cle = `${modele}|${format}|${vedette}`;
  // Les réglages ont changé : l'image précédente reste visible, mais ne peut plus être partagée.
  const pret = rendu?.cle === cle && "fichier" in rendu ? rendu : null;

  useEffect(() => {
    let abandon = false;
    const ordonnes = modele === "vedette" ? [...plats].sort((a, b) => Number(b.id === vedette) - Number(a.id === vedette)) : plats;
    const textes = {
      restaurant: infos.restaurant, titre: t("titreImage"), jour: infos.jour, service: infos.service, appel: t(infos.invitation ? "appelQr" : "appel"), adresse: infos.adresse, signature: t("signature"),
      aussi: (noms: string) => t("aussi", { plats: noms }),
    };
    dessinerAffiche({ format, modele, plats: ordonnes, couleurs: infos.couleurs, invitation: infos.invitation, textes })
      .catch(() => null)
      .then((image) => {
        if (abandon) return;
        if (!image) return setRendu({ cle, echec: true });
        const fichier = new File([image], `${infos.fichier}.jpg`, { type: "image/jpeg" });
        setRendu({ cle, fichier, adresse: URL.createObjectURL(image) });
      });
    return () => {
      abandon = true;
    };
  }, [cle, modele, format, vedette, plats, infos, t]);

  const adresse = rendu && "adresse" in rendu ? rendu.adresse : null;
  useEffect(() => (adresse ? () => URL.revokeObjectURL(adresse) : undefined), [adresse]);

  const telecharger = () => {
    if (!pret) return;
    const lien = document.createElement("a");
    lien.href = pret.adresse;
    lien.download = pret.fichier.name;
    lien.click();
    setMessage({ ton: "info", texte: t("telecharge") });
  };
  const partager = async () => {
    if (!pret) return;
    if (!navigator.canShare?.({ files: [pret.fichier] })) return telecharger();
    try {
      await navigator.share({ files: [pret.fichier], text: legende.trim() || undefined });
    } catch (erreur) {
      // Fermer le menu de partage n'est pas une erreur.
      if (!(erreur instanceof DOMException && erreur.name === "AbortError")) setMessage({ ton: "erreur", texte: t("partageImpossible") });
    }
  };

  const { largeur, hauteur } = FORMATS[format];
  return (
    <Fenetre titre={t("titre")} large onFermer={onFermer}>
      <div className="grid items-start gap-6 bureau:grid-cols-2">
        <div className="mx-auto w-full max-w-72" aria-busy={!pret}>
          {adresse ? (
            <Image src={adresse} alt={t("apercu", { plats: plats.map((p) => p.nom).join(", ") })} width={largeur} height={hauteur} unoptimized className={`h-auto w-full rounded-box transition-opacity ${pret ? "" : "opacity-50"}`} />
          ) : (
            <div className="flex aspect-9/16 items-center justify-center rounded-box bg-base-200">{!rendu && <span className="loading loading-spinner" aria-label={t("preparation")} />}</div>
          )}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-4">
          <Segments label={t("format")} choisi={format} onChoisir={setFormat} options={(["statut", "carre"] as const).map((f) => ({ valeur: f, texte: t(`formats.${f}`) }))} />
          <Segments label={t("modele")} choisi={modele} onChoisir={setModele} options={MODELES.map((m) => ({ valeur: m, texte: t(`modeles.${m}`) }))} />
          {modele === "vedette" && plats.length > 1 && (
            <Selection nom="vedette" label={t("vedette")} value={vedette} onChange={(e) => setVedette(e.target.value)} options={plats.map((p) => ({ valeur: p.id, texte: p.nom }))} className="w-full" />
          )}
          <div className="w-full">
            <ZoneTexte nom="legende" label={t("legende")} aide={t("legendeAide")} value={legende} onChange={(e) => setLegende(e.target.value)} maxLength={600} />
          </div>
          {rendu && "echec" in rendu && <Message ton="erreur">{t("echec")}</Message>}
          {message && <Message ton={message.ton}>{message.texte}</Message>}
          <div className="flex w-full flex-wrap gap-2">
            <Bouton onClick={() => void partager()} disabled={!pret}>
              <Share2 aria-hidden size={20} />
              {t("partager")}
            </Bouton>
            <Bouton variante="discret" onClick={telecharger} disabled={!pret}>
              <Download aria-hidden size={20} />
              {t("telecharger")}
            </Bouton>
          </div>
          <p className="text-petit text-texte-doux">{t("aide")}</p>
          {!infos.invitation && (
            <Message>
              {t("sansPage")}{" "}
              <Link href="/settings" className="font-semibold underline">
                {t("ouvrirReglages")}
              </Link>
            </Message>
          )}
        </div>
      </div>
    </Fenetre>
  );
}

"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Fenetre } from "@/components/ui/fenetre";
import { Message } from "@/components/ui/message";
import { ZoneTexte } from "@/components/ui/zone-texte";
import { FORMATS, type FormatAffiche } from "@/lib/menu/affiche";
import { BoutonsPartage } from "./boutons-partage";

export type ImageGardee = {
  id: string;
  cle: string;
  format: FormatAffiche;
  legende: string;
  /** « Jeudi 31 décembre, midi ». */
  titre: string;
  /** « Partagée le 31 déc. à 10:12 ». */
  quand: string;
  /** Le jour écrit sur l'image est passé. */
  ancienne: boolean;
  /** Nom du fichier téléchargé. */
  fichier: string;
};

/** Images du menu déjà partagées : en rouvrir une pour la publier de nouveau (cahier 4.6). */
export function ImagesGardees({ images }: { images: ImageGardee[] }) {
  const t = useTranslations("menu.images");
  const [ouverte, setOuverte] = useState<ImageGardee | null>(null);
  if (images.length === 0) return <p className="py-6 text-texte-doux">{t("aucune")}</p>;
  return (
    <>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {images.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => setOuverte(i)} className="flex w-full cursor-pointer flex-col gap-2 rounded-box p-2 text-left transition-colors hover:bg-base-100">
              <span className="relative block aspect-9/16 w-full overflow-hidden rounded-field bg-base-200">
                <Image src={`/photos/${i.cle}`} alt="" fill sizes="(min-width: 1280px) 200px, (min-width: 640px) 30vw, 45vw" className="object-contain" />
              </span>
              <span className="font-semibold first-letter:uppercase">{i.titre}</span>
              <span className="text-petit text-texte-doux">{i.quand}</span>
            </button>
          </li>
        ))}
      </ul>
      {ouverte && <FenetreImage image={ouverte} onFermer={() => setOuverte(null)} />}
    </>
  );
}

function FenetreImage({ image, onFermer }: { image: ImageGardee; onFermer: () => void }) {
  const t = useTranslations("menu.images");
  const tAffiche = useTranslations("menu.affiche");
  const [legende, setLegende] = useState(image.legende);
  const [fichier, setFichier] = useState<File | "echec" | null>(null);
  const adresse = `/photos/${image.cle}`;

  // Chargée à l'ouverture : au moment de l'appui sur « Partager », elle doit déjà être là.
  useEffect(() => {
    let abandon = false;
    fetch(adresse)
      .then(async (r) => (r.ok ? new File([await r.blob()], image.fichier, { type: "image/jpeg" }) : ("echec" as const)))
      .catch(() => "echec" as const)
      .then((f) => {
        if (!abandon) setFichier(f);
      });
    return () => {
      abandon = true;
    };
  }, [adresse, image.fichier]);

  const { largeur, hauteur } = FORMATS[image.format];
  return (
    <Fenetre titre={image.titre} large onFermer={onFermer}>
      <div className="grid items-start gap-6 bureau:grid-cols-2">
        <Image src={adresse} alt={t("apercu", { titre: image.titre })} width={largeur} height={hauteur} unoptimized className="mx-auto h-auto w-full max-w-72 rounded-box" />
        <div className="flex min-w-0 flex-col items-start gap-4">
          {image.ancienne && <Message>{t("ancienne")}</Message>}
          <div className="w-full">
            <ZoneTexte nom="legende" label={tAffiche("legende")} aide={tAffiche("legendeAide")} value={legende} onChange={(e) => setLegende(e.target.value)} maxLength={600} />
          </div>
          {fichier === "echec" && <Message ton="erreur">{t("echec")}</Message>}
          <BoutonsPartage image={fichier instanceof File ? { fichier, adresse } : null} legende={legende} />
        </div>
      </div>
    </Fenetre>
  );
}

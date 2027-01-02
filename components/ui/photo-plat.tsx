import Image from "next/image";
import { Soup } from "lucide-react";

const FORMES = {
  /** Vignette carrée de 56 px, dans une liste. */
  vignette: { classes: "size-14 rounded-field", tailles: "56px", icone: 24 },
  /** Photo de carte, toute la largeur disponible, au format 4/3. */
  carte: { classes: "aspect-4/3 w-full rounded-box", tailles: "(min-width: 448px) 210px, 45vw", icone: 36 },
  /** Même format, d'un bord à l'autre d'une petite carte de plat. */
  grille: { classes: "aspect-4/3 w-full", tailles: "(min-width: 640px) 300px, 46vw", icone: 36 },
  /** Grande photo en haut d'une carte de plat, d'un bord à l'autre : c'est la carte qui arrondit les coins. */
  affiche: { classes: "aspect-3/2 w-full", tailles: "(min-width: 448px) 416px, 92vw", icone: 48 },
} as const;

type PhotoPlatProps = {
  /** Nom de la photo rangée, adresse « blob: » d'un aperçu, ou null : une icône prend sa place. */
  photo: string | null;
  forme?: keyof typeof FORMES;
  /** Plat épuisé : photo en gris. Toujours écrire « Épuisé » à côté. */
  grise?: boolean;
};

/** Photo d'un plat, recadrée sans être déformée. Le nom du plat est toujours écrit à côté : elle reste muette pour les lecteurs d'écran. */
export function PhotoPlat({ photo, forme = "vignette", grise = false }: PhotoPlatProps) {
  const { classes, tailles, icone } = FORMES[forme];
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-base-200 text-texte-doux ${classes}`}>
      {photo ? (
        <Image src={photo.startsWith("blob:") ? photo : `/photos/${photo}`} alt="" fill sizes={tailles} className={`object-cover ${grise ? "grayscale" : ""}`} />
      ) : (
        <Soup aria-hidden size={icone} />
      )}
    </span>
  );
}

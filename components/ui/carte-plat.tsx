import { PhotoPlat } from "./photo-plat";

type CartePlatProps = {
  plat: { nom: string; description: string | null; photoCle: string | null };
  /** Une seule colonne, ou cartes à faire glisser : photo et nom plus grands. */
  grande?: boolean;
  /** Plat épuisé : photo grise et nom adouci. Toujours écrire « Épuisé » dans `badges`. */
  epuise?: boolean;
  /** États posés sur la photo. */
  badges?: React.ReactNode;
  /** Icône au bout du nom (crayon, coche). */
  icone?: React.ReactNode;
  /** Boutons au bas de la carte. */
  children?: React.ReactNode;
  /** Fond et bordure, selon ce qu'il y a derrière. */
  className?: string;
};

/** Un plat : photo d'un bord à l'autre, états sur la photo, nom et description dessous. La même partout. */
export function CartePlat({ plat, grande = false, epuise = false, badges, icone, children, className = "bg-surface" }: CartePlatProps) {
  return (
    <span className={`flex w-full min-w-0 flex-col overflow-hidden text-left ${grande ? "rounded-bloc" : "rounded-box"} ${className}`}>
      <span className="relative block">
        <PhotoPlat photo={plat.photoCle} forme={grande ? "affiche" : "grille"} grise={epuise} />
        {badges && <span className="absolute inset-x-2.5 top-2.5 flex flex-wrap gap-1.5">{badges}</span>}
      </span>
      <span className={`flex flex-1 flex-col ${grande ? "gap-4 p-4" : "gap-3 p-3"}`}>
        <span className="flex flex-1 flex-col gap-1">
          <span className="flex items-start justify-between gap-2">
            <span className={`min-w-0 font-titre font-semibold break-words ${grande ? "text-sous-titre" : "text-corps"} ${epuise ? "text-texte-doux" : ""}`}>{plat.nom}</span>
            {icone}
          </span>
          {plat.description && <span className="line-clamp-3 text-petit break-words text-texte-doux">{plat.description}</span>}
        </span>
        {children}
      </span>
    </span>
  );
}

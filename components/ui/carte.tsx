const TONS = {
  /** Carte blanche posée sur le fond de l'écran (liste, formulaire, tableau). */
  surface: "bg-surface",
  /** Carte de marque en vert, crème dessus (carte d'abonnement de l'accueil client). */
  marque: "bg-marque text-marque-content",
  /** Fond légèrement teinté (bloc compte, bandeau d'information). */
  attenue: "bg-base-200",
} as const;

type CarteProps = {
  ton?: keyof typeof TONS;
  /** Grand bloc : coins de 28 px et marges plus larges, pour l'élément vedette d'un écran. */
  grande?: boolean;
  /** Balise : section si la carte a un titre, sinon div. */
  as?: "div" | "section" | "article" | "li";
  className?: string;
  children: React.ReactNode;
};

/** Carte : regroupe un contenu. Aplat sans ombre, coins de 20 px (28 px en grand bloc). */
export function Carte({ ton = "surface", grande = false, as: Balise = "div", className, children }: CarteProps) {
  const forme = grande ? "rounded-bloc p-5 bureau:p-6" : "rounded-box p-4";
  return <Balise className={[TONS[ton], forme, className].filter(Boolean).join(" ")}>{children}</Balise>;
}

const THEMES = {
  claire: "fadidi",
  marque: "fadidi-marque",
  nuit: "fadidi-nuit",
} as const;

export type NomAmbiance = keyof typeof THEMES;

type AmbianceProps = {
  nom: NomAmbiance;
  as?: "div" | "main" | "section";
  className?: string;
  children: React.ReactNode;
};

/**
 * Applique une des trois ambiances Fadidi (claire, marque, nuit) à une zone de l'écran.
 * Tous les composants à l'intérieur prennent les couleurs de l'ambiance, sans rien leur passer.
 */
export function Ambiance({ nom, as: Balise = "div", className, children }: AmbianceProps) {
  return (
    <Balise data-theme={THEMES[nom]} className={["bg-base-100 text-base-content", className].filter(Boolean).join(" ")}>
      {children}
    </Balise>
  );
}

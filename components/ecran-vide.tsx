type EcranVideProps = {
  titre: string;
  message: string;
  /** Fond vert nuit, pour le scanner et la cuisine. */
  sombre?: boolean;
};

/** Écran provisoire des lots 1 à 8 : titre de la page et lot qui la construira. */
export function EcranVide({ titre, message, sombre = false }: EcranVideProps) {
  return (
    <section className={sombre ? "min-h-dvh bg-neutral p-6 text-neutral-content" : ""}>
      <h1 className="text-3xl">{titre}</h1>
      <p className={sombre ? "mt-2 opacity-80" : "mt-2 text-texte-doux"}>{message}</p>
    </section>
  );
}

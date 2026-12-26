type TitreSectionProps = {
  /** Icône lucide, taille 20. */
  icone: React.ReactNode;
  titre: string;
  aide?: string;
  /** À droite : onglets, lien « Tout voir »… */
  action?: React.ReactNode;
};

/** En-tête d'une carte : icône dans un carré teinté, titre, aide, et une action à droite. */
export function TitreSection({ icone, titre, aide, action }: TitreSectionProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-field bg-base-200">
          {icone}
        </span>
        <div className="min-w-0">
          <h2 className="text-sous-titre">{titre}</h2>
          {aide && <p className="text-petit text-texte-doux">{aide}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

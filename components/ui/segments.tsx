"use client";

type SegmentsProps<T extends string> = {
  label: string;
  options: { valeur: T; texte: string; icone?: React.ReactNode }[];
  choisi: T;
  onChoisir: (valeur: T) => void;
};

/** Petit choix immédiat entre deux ou trois affichages (7 ou 30 jours, repas ou encaissements). */
export function Segments<T extends string>({ label, options, choisi, onChoisir }: SegmentsProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-box bg-base-200 p-1">
      {options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          aria-pressed={o.valeur === choisi}
          onClick={() => onChoisir(o.valeur)}
          className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-field px-3.5 font-titre font-semibold transition-colors ${o.valeur === choisi ? "bg-primary text-primary-content" : "hover:bg-base-300"}`}
        >
          {o.icone}
          {o.texte}
        </button>
      ))}
    </div>
  );
}

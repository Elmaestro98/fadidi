type SelectionProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "name" | "children"> & {
  nom: string;
  label: string;
  options: { valeur: string; texte: string }[];
};

/** Liste déroulante avec libellé toujours visible. Même forme que Champ : 48 px de haut, coins de 12 px. */
export function Selection({ nom, label, options, id = nom, className, ...reste }: SelectionProps) {
  return (
    <div className={["flex flex-col gap-1.5", className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="text-petit font-semibold">
        {label}
      </label>
      <select {...reste} id={id} name={nom} className="select w-full border-texte-doux bg-surface text-corps">
        {options.map(({ valeur, texte }) => (
          <option key={valeur} value={valeur}>
            {texte}
          </option>
        ))}
      </select>
    </div>
  );
}

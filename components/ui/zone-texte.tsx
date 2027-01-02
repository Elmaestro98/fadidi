import { CircleAlert } from "lucide-react";

type ZoneTexteProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "name"> & { nom: string; label: string; aide?: string; erreur?: string };

/** Texte de plusieurs lignes : même forme et mêmes règles que `Champ`. */
export function ZoneTexte({ nom, label, aide, erreur, id = nom, rows = 4, ...reste }: ZoneTexteProps) {
  const idAide = aide ? `${id}-aide` : undefined;
  const idErreur = erreur ? `${id}-erreur` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-petit font-semibold">
        {label}
      </label>
      <textarea
        {...reste}
        id={id}
        name={nom}
        rows={rows}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={[idErreur, idAide].filter(Boolean).join(" ") || undefined}
        className={`textarea w-full border-texte-doux bg-surface text-corps ${erreur ? "textarea-error" : ""}`}
      />
      {erreur && (
        <p id={idErreur} className="flex items-start gap-1.5 self-start rounded-field bg-error px-2.5 py-1 text-petit font-semibold text-error-content">
          <CircleAlert aria-hidden size={16} className="mt-0.5 shrink-0" />
          {erreur}
        </p>
      )}
      {aide && (
        <p id={idAide} className="text-petit text-texte-doux">
          {aide}
        </p>
      )}
    </div>
  );
}

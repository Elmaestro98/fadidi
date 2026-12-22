import { CircleAlert } from "lucide-react";

type ChampProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id" | "name"> & {
  /** Nom du champ (envoyé au serveur) ; sert aussi d'identifiant. */
  nom: string;
  label: string;
  /** Aide sous le champ (format attendu…). */
  aide?: string;
  /** Message d'erreur renvoyé par la validation Zod côté serveur. */
  erreur?: string;
};

/**
 * Champ de formulaire : libellé toujours visible (jamais seulement un placeholder),
 * aide et erreur reliées au champ pour les lecteurs d'écran. 48 px de haut, coins de 12 px.
 */
export function Champ({ nom, label, aide, erreur, className, ...reste }: ChampProps) {
  const idAide = aide ? `${nom}-aide` : undefined;
  const idErreur = erreur ? `${nom}-erreur` : undefined;
  return (
    <div className={["flex flex-col gap-1.5", className].filter(Boolean).join(" ")}>
      <label htmlFor={nom} className="text-petit font-semibold">
        {label}
      </label>
      <input
        {...reste}
        id={nom}
        name={nom}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={[idErreur, idAide].filter(Boolean).join(" ") || undefined}
        className={`input w-full border-texte-doux bg-surface text-corps ${erreur ? "input-error" : ""}`}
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

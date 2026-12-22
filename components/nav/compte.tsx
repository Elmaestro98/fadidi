import { BoutonDeconnexion } from "@/components/bouton-deconnexion";

type CompteProps = {
  /** Nom du restaurant (vide pour le super-admin). */
  titre: string;
  nom: string;
  role: string;
  libelleDeconnexion: string;
};

/** Initiales pour la pastille : « Fatou Sarr » donne « FS ». */
function initiales(nom: string) {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]?.toUpperCase())
    .join("");
}

/** Bloc du compte en bas du menu latéral (maquettes gerant/*). */
export function Compte({ titre, nom, role, libelleDeconnexion }: CompteProps) {
  return (
    <div className="flex flex-col gap-2 bureau:mt-auto">
      <div className="flex min-h-16 items-center gap-3 rounded-2xl bg-base-200 px-3 py-2">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent font-titre font-semibold text-accent-content">
          {initiales(nom)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate leading-5 font-semibold">{titre}</span>
          <span className="block truncate text-sm leading-5 text-texte-doux">
            {nom} · {role}
          </span>
        </span>
      </div>
      <BoutonDeconnexion label={libelleDeconnexion} className="btn btn-ghost btn-sm justify-start text-texte-doux" />
    </div>
  );
}

import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { LogoRestaurant } from "@/components/ui/logo-restaurant";
import { Pastille } from "@/components/ui/pastille";

type CompteProps = {
  /** Nom du restaurant (vide pour le super-admin). */
  titre: string;
  /** Logo du restaurant ; sans lui, les initiales de la personne. */
  logo?: string | null;
  nom: string;
  role: string;
  libelleDeconnexion: string;
};

/** Bloc du compte en bas du menu latéral (maquettes gerant/*). */
export function Compte({ titre, logo = null, nom, role, libelleDeconnexion }: CompteProps) {
  return (
    <div className="flex flex-col gap-2 bureau:mt-auto">
      <div className="flex min-h-16 items-center gap-3 rounded-box bg-base-200 px-3 py-2">
        {logo ? <LogoRestaurant logo={logo} taille="petite" /> : <Pastille nom={nom} ton="ambre" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate leading-5 font-semibold">{titre}</span>
          <span className="block truncate text-petit text-texte-doux">
            {nom} · {role}
          </span>
        </span>
      </div>
      <BoutonDeconnexion label={libelleDeconnexion} className="btn btn-ghost btn-sm justify-start text-texte-doux" />
    </div>
  );
}

import Link from "next/link";
import { useTranslations } from "next-intl";

const VARIANTES = {
  /** Action principale de l'écran : une seule par écran. Vert sur crème, ambre sur vert. */
  principal: "btn-primary",
  /** Action secondaire mise en avant : ambre sur crème, crème sur vert. */
  secondaire: "btn-secondary",
  /** Action discrète : annuler, retour, lien d'appoint. */
  discret: "btn-ghost",
  /** Action destructrice ou de refus (annuler un abonnement…). */
  danger: "btn-error",
} as const;

const TAILLES = {
  normal: "", // 48 px de haut
  grand: "btn-lg font-titre", // actions phares : vendre, valider un scan
} as const;

type Commun = {
  variante?: keyof typeof VARIANTES;
  taille?: keyof typeof TAILLES;
  /** Occupe toute la largeur (téléphone). */
  pleineLargeur?: boolean;
  className?: string;
  children: React.ReactNode;
};

type BoutonProps = Commun &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: undefined;
    /** Affiche un indicateur et bloque les clics pendant une opération. */
    chargement?: boolean;
  };

type LienBoutonProps = Commun & { href: string; chargement?: undefined };

function classes({ variante = "principal", taille = "normal", pleineLargeur, className }: Commun) {
  return ["btn", VARIANTES[variante], TAILLES[taille], pleineLargeur && "w-full", className].filter(Boolean).join(" ");
}

/**
 * Bouton Fadidi. Avec href, c'est un lien qui a l'air d'un bouton (navigation) ;
 * sans href, un vrai bouton (action). Hauteur ≥ 48 px, en pilule.
 */
export function Bouton(props: BoutonProps | LienBoutonProps) {
  const t = useTranslations("ui");

  if (props.href !== undefined) {
    const { href, children, variante, taille, pleineLargeur, className } = props;
    return (
      <Link href={href} className={classes({ variante, taille, pleineLargeur, className, children })}>
        {children}
      </Link>
    );
  }

  const { children, variante, taille, pleineLargeur, className, chargement = false, disabled, type = "button", ...reste } = props;
  return (
    <button
      {...reste}
      type={type}
      disabled={disabled || chargement}
      aria-busy={chargement || undefined}
      className={classes({ variante, taille, pleineLargeur, className, children })}
    >
      {chargement && <span className="loading loading-spinner loading-sm" aria-label={t("chargement")} />}
      {children}
    </button>
  );
}

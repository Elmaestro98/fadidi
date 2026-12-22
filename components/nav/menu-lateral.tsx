import { Logo } from "@/components/logo";
import { LienNav } from "@/components/nav/lien-nav";

export type LienMenu = {
  href: string;
  label: string;
  icone: React.ReactNode;
  exact?: boolean;
};

type MenuLateralProps = {
  /** Nom du menu pour les lecteurs d'écran. */
  label: string;
  liens: LienMenu[];
  /** Bouton principal affiché sous le logo (ex. « Vendre un abonnement »). */
  action?: React.ReactNode;
  /** Bloc du compte, en bas du menu (restaurant, personne, déconnexion). */
  compte?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * Gabarit des espaces gérant et super-admin : menu à gauche sur ordinateur,
 * en haut et défilant sous 900 px (maquettes gerant/*).
 */
export function MenuLateral({ label, liens, action, compte, children }: MenuLateralProps) {
  return (
    <div className="flex min-h-dvh flex-col bureau:flex-row">
      <aside className="flex min-w-0 flex-col gap-3.5 px-4 pt-5 bureau:sticky bureau:top-0 bureau:h-dvh bureau:w-66 bureau:shrink-0 bureau:gap-6 bureau:pt-7 bureau:pr-4 bureau:pb-6 bureau:pl-6">
        <Logo variante="vert" largeur={124} className="ml-3" priority />
        {action}
        <nav aria-label={label} className="flex gap-1 overflow-x-auto [scrollbar-width:none] bureau:flex-col bureau:overflow-visible">
          {liens.map((lien) => (
            <LienNav key={lien.href} href={lien.href} variante="lateral" exact={lien.exact}>
              {lien.icone}
              {lien.label}
            </LienNav>
          ))}
        </nav>
        {compte}
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-5 pb-6 bureau:px-8 bureau:pt-7">{children}</main>
    </div>
  );
}

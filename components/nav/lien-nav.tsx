"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const STYLES = {
  // Menu latéral du gérant et du super-admin (maquettes gerant/*).
  lateral: {
    base: "flex min-h-12 shrink-0 items-center gap-3 rounded-[14px] px-3.5 font-medium text-texte-doux transition-colors hover:bg-surface/70 hover:text-primary",
    actif: "bg-surface font-semibold text-primary",
  },
  // Barre du bas du client (maquettes client/*).
  bas: {
    base: "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] text-[13px] leading-4 font-semibold text-texte-doux",
    actif: "bg-primary text-primary-content",
  },
} as const;

type LienNavProps = {
  href: string;
  variante: keyof typeof STYLES;
  /** Actif seulement sur cette adresse exacte (lien racine d'un espace, ex. /admin). */
  exact?: boolean;
  children: React.ReactNode;
};

/** Lien de menu, mis en valeur quand sa page (ou une sous-page) est affichée. */
export function LienNav({ href, variante, exact = false, children }: LienNavProps) {
  const pathname = usePathname();
  const actif = pathname === href || (!exact && pathname.startsWith(`${href}/`));
  const style = STYLES[variante];
  return (
    <Link href={href} aria-current={actif ? "page" : undefined} className={actif ? `${style.base} ${style.actif}` : style.base}>
      {children}
    </Link>
  );
}

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ChiffreAnime } from "@/components/ui/chiffre-anime";
import { MiniCourbe } from "@/components/ui/graphiques";

const TONS = {
  surface: "bg-surface",
  marque: "bg-marque text-marque-content",
  /** À traiter : quelque chose attend le gérant. */
  ambre: "bg-accent text-accent-content",
} as const;

type CarteChiffreProps = {
  ton?: keyof typeof TONS;
  /** Icône lucide, taille 20. */
  icone: React.ReactNode;
  libelle: string;
  valeur: number;
  /** Petit texte après le nombre : « FCFA ». */
  unite?: string;
  /** Une ligne sous le nombre : comparaison ou tendance. */
  detail?: React.ReactNode;
  /** Dernières valeurs, en mini-courbe décorative. */
  courbe?: number[];
  /** Rend toute la carte cliquable. */
  href?: string;
};

/** Chiffre clé d'un tableau de bord : icône, libellé, grand nombre animé, comparaison et mini-courbe. */
export function CarteChiffre({ ton = "surface", icone, libelle, valeur, unite, detail, courbe, href }: CarteChiffreProps) {
  const classes = `group flex min-w-0 flex-col gap-3 overflow-hidden rounded-bloc p-5 ${TONS[ton]}`;
  const contenu = (
    <>
      <span className="flex items-center gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-field bg-current/10">
          {icone}
        </span>
        <span className="min-w-0 flex-1 font-semibold">{libelle}</span>
        {href && <ChevronRight aria-hidden size={18} className="shrink-0 transition-transform group-hover:translate-x-1" />}
      </span>
      <span className="font-titre text-titre font-semibold">
        <ChiffreAnime valeur={valeur} />
        {unite && <span className="text-corps"> {unite}</span>}
      </span>
      {detail && <span className="text-petit">{detail}</span>}
      {courbe && (
        <span aria-hidden className="-mx-5 mt-auto -mb-5 block h-14">
          <MiniCourbe valeurs={courbe} />
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={classes}>
      {contenu}
    </Link>
  ) : (
    <div className={classes}>{contenu}</div>
  );
}

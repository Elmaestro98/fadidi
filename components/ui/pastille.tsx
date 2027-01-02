import Image from "next/image";

const TONS = {
  /** Personne mise en avant : compte connecté, client ouvert. */
  ambre: "bg-accent text-accent-content",
  /** Personne dans une liste. */
  neutre: "bg-base-200 text-base-content",
} as const;

/** « Fatou Sarr » donne « FS ». */
function initiales(nom: string) {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]?.toUpperCase())
    .join("");
}

type PastilleProps = {
  nom: string;
  ton?: keyof typeof TONS;
  grande?: boolean;
  /** 144 px : reconnaître la personne (résultat du scan, fiche client). */
  geante?: boolean;
  /** Nom de la photo du client ; sans photo, ou si elle ne charge pas, les initiales restent visibles. */
  photo?: string | null;
};

/** Pastille ronde : photo ou initiales d'une personne. Décorative : le nom est toujours écrit à côté. */
export function Pastille({ nom, ton = "neutre", grande = false, geante = false, photo = null }: PastilleProps) {
  const taille = geante ? "size-36 text-chiffre" : grande ? "size-16 text-sous-titre" : "size-10";
  return (
    <span aria-hidden className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-titre font-semibold ${taille} ${TONS[ton]}`}>
      {initiales(nom)}
      {/* Déjà réduite, et réservée aux personnes connectées : l'optimiseur de Next.js ne pourrait pas la lire. */}
      {photo && <Image src={`/api/client-photos/${photo}`} alt="" fill unoptimized priority={geante} className="object-cover" />}
    </span>
  );
}

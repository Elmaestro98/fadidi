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

/** Pastille ronde aux initiales d'une personne. Décorative : le nom est toujours écrit à côté. */
export function Pastille({ nom, ton = "neutre", grande = false }: { nom: string; ton?: keyof typeof TONS; grande?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-titre font-semibold ${grande ? "size-16 text-sous-titre" : "size-10"} ${TONS[ton]}`}
    >
      {initiales(nom)}
    </span>
  );
}

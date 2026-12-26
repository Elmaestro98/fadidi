const TONS = {
  /** Information neutre (formule, créneau). */
  neutre: "bg-base-200 text-base-content",
  /** À remarquer : nouveau, bientôt expiré, repas du jour. Vert sur ambre (6,4:1). */
  ambre: "bg-accent text-accent-content",
  /** Actif, payé. */
  succes: "bg-success text-success-content",
  /** Expiré, suspendu, impayé. */
  erreur: "bg-error text-error-content",
} as const;

type BadgeProps = {
  ton?: keyof typeof TONS;
  /** Icône lucide facultative, placée avant le texte. */
  icone?: React.ReactNode;
  children: React.ReactNode;
};

/** Pastille d'état en pilule. Le texte dit l'état : la couleur ne doit jamais être la seule information. */
export function Badge({ ton = "neutre", icone, children }: BadgeProps) {
  return (
    <span className={`inline-flex min-h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-mini font-semibold ${TONS[ton]}`}>
      {icone}
      {children}
    </span>
  );
}

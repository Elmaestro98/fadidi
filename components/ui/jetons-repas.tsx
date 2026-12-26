/** Au-delà, les ronds deviennent trop nombreux pour être comptés d'un coup d'œil. */
const MAX = 40;

/**
 * Un rond par repas : plein s'il reste à prendre, vide s'il est consommé (maquette client/01).
 * Décoratif : le chiffre est toujours écrit à côté. Rien au-delà de 40 repas.
 */
export function JetonsRepas({ restants, total }: { restants: number; total: number }) {
  if (total > MAX) return null;
  return (
    <div aria-hidden className="grid grid-cols-10 gap-2">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`aspect-square rounded-full border-2 ${i < restants ? "border-accent bg-accent" : "border-current opacity-40"}`} />
      ))}
    </div>
  );
}

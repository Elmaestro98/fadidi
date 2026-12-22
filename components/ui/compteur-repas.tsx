import { useTranslations } from "next-intl";

type CompteurRepasProps = {
  restants: number;
  total: number;
  /** Taille du chiffre : chiffre (52 px) pour l'accueil, geant (84 px) pour l'écran du QR. */
  taille?: "chiffre" | "geant";
};

/**
 * Compteur de repas restants : le chiffre que le client regarde le plus.
 * Grand chiffre en Outfit, total à côté, barre de progression ambre (lisible sur vert comme sur crème).
 */
export function CompteurRepas({ restants, total, taille = "chiffre" }: CompteurRepasProps) {
  const t = useTranslations("ui.compteur");
  const part = total > 0 ? Math.min(100, Math.max(0, Math.round((restants / total) * 100))) : 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-baseline gap-2 font-titre">
        <span className={`${taille === "geant" ? "text-geant" : "text-chiffre"} font-semibold tabular-nums`}>{restants}</span>
        <span className="text-sous-titre opacity-80">{t("sur", { total })}</span>
      </p>
      <p className="text-petit opacity-80">{t("restants", { restants })}</p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={restants}
        aria-label={t("label")}
        className="h-2.5 overflow-hidden rounded-full bg-current/20"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${part}%` }} />
      </div>
    </div>
  );
}

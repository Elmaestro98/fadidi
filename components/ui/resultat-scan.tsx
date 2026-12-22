import { CircleCheck, CircleX } from "lucide-react";
import { useTranslations } from "next-intl";
import { Vibration } from "@/components/ui/vibration";

// Une vibration courte si accepté, trois si refusé : le serveur comprend sans regarder l'écran.
const VIBRATION_ACCEPTE = 120;
const VIBRATION_REFUS = [90, 70, 90, 70, 90];

type ResultatScanProps = {
  statut: "accepte" | "refuse";
  /** Nom du client (scan accepté) ou motif du refus (cahier, section 5.4), en une phrase. */
  detail: string;
  /** Ligne d'appoint : « 11 repas restants », « Expiré le 3 janvier »… */
  complement?: string;
  /** Vibration du téléphone à l'affichage (désactivée dans le catalogue). */
  vibrer?: boolean;
};

/**
 * Résultat d'un scan, compris d'un coup d'œil : grand bloc vert ou rouge, grande icône,
 * un mot, et une vibration différente. Ce sont les seuls endroits où le vert validation
 * et le rouge refus couvrent l'écran.
 */
export function ResultatScan({ statut, detail, complement, vibrer = true }: ResultatScanProps) {
  const t = useTranslations("ui.scan");
  const accepte = statut === "accepte";
  const Icone = accepte ? CircleCheck : CircleX;
  return (
    <div
      role="status"
      aria-live="assertive"
      className={`flex min-h-80 flex-col items-center justify-center gap-4 rounded-bloc p-6 text-center ${
        accepte ? "bg-success text-success-content" : "bg-error text-error-content"
      }`}
    >
      {vibrer && <Vibration motif={accepte ? VIBRATION_ACCEPTE : VIBRATION_REFUS} />}
      <Icone aria-hidden size={96} strokeWidth={2.25} />
      <p className="font-titre text-titre font-semibold">{accepte ? t("accepte") : t("refuse")}</p>
      <p className="text-sous-titre font-semibold">{detail}</p>
      {complement && <p className="text-corps opacity-90">{complement}</p>}
    </div>
  );
}

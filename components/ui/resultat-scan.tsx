import { CircleCheck, CircleX, Hourglass } from "lucide-react";
import { useTranslations } from "next-intl";
import { Vibration } from "@/components/ui/vibration";

// Une vibration courte si accepté, trois si refusé : le serveur comprend sans regarder l'écran.
const VIBRATION_ACCEPTE = 120;
const VIBRATION_REFUS = [90, 70, 90, 70, 90];

const STATUTS = {
  accepte: { classes: "bg-success text-success-content", Icone: CircleCheck, vibration: VIBRATION_ACCEPTE },
  refuse: { classes: "bg-error text-error-content", Icone: CircleX, vibration: VIBRATION_REFUS },
  /** Sans réseau : ni accepté ni refusé, le scan sera vérifié plus tard (F-22). */
  attente: { classes: "bg-accent text-accent-content", Icone: Hourglass, vibration: VIBRATION_ACCEPTE },
} as const;

type ResultatScanProps = {
  statut: keyof typeof STATUTS;
  /** Nom du client (scan accepté) ou motif du refus (cahier, section 5.4), en une phrase. */
  detail: string;
  /** Ligne d'appoint : « 11 repas restants », « Expiré le 3 janvier »… */
  complement?: string;
  /** Photo de la personne, au-dessus de l'icône. */
  illustration?: React.ReactNode;
  /** Vibration du téléphone à l'affichage (désactivée dans le catalogue). */
  vibrer?: boolean;
};

/**
 * Résultat d'un scan, compris d'un coup d'œil : grand bloc vert, rouge ou ambre (en attente), grande icône,
 * un mot, et une vibration différente. Ce sont les seuls endroits où le vert validation
 * et le rouge refus couvrent l'écran.
 */
export function ResultatScan({ statut, detail, complement, illustration, vibrer = true }: ResultatScanProps) {
  const t = useTranslations("ui.scan");
  const { classes, Icone, vibration } = STATUTS[statut];
  return (
    <div
      role="status"
      aria-live="assertive"
      className={`flex min-h-80 flex-col items-center justify-center gap-4 rounded-bloc p-6 text-center ${classes}`}
    >
      {vibrer && <Vibration motif={vibration} />}
      {illustration}
      <Icone aria-hidden size={illustration ? 56 : 96} strokeWidth={2.25} />
      <p className="font-titre text-titre font-semibold">{t(statut)}</p>
      <p className="text-sous-titre font-semibold">{detail}</p>
      {complement && <p className="text-corps opacity-90">{complement}</p>}
    </div>
  );
}

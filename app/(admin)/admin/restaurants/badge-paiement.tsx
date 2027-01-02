import { useTranslations } from "next-intl";
import type { EtatFacturation } from "@/lib/admin/facturation";
import { Badge } from "@/components/ui/badge";

const TONS = { A_JOUR: "succes", BIENTOT: "ambre", ESSAI: "neutre", ESSAI_FINI: "erreur", RETARD: "erreur", A_FIXER: "neutre" } as const;

/** Où en est un restaurant avec Fadidi : essai, à jour, en retard. */
export function BadgePaiement({ etat: { etat, jours } }: { etat: EtatFacturation }) {
  const t = useTranslations("admin.facturation");
  return <Badge ton={TONS[etat]}>{t(`etats.${etat}`, { n: jours })}</Badge>;
}

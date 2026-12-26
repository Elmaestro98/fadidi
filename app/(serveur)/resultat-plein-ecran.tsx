"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ResultatScan } from "@/components/ui/resultat-scan";
import type { Resultat } from "./envoyer-scan";

/** Résultat d'un repas, en vert ou rouge sur tout l'écran (F-21). Commun au scanner et à la recherche. */
export function ResultatPleinEcran({ resultat, suivant, onSuivant }: { resultat: Resultat; suivant: string; onSuivant: () => void }) {
  const t = useTranslations("scan");
  return (
    <div className={`fixed inset-0 z-10 flex flex-col justify-between gap-4 overflow-y-auto p-4 ${resultat.ok ? "bg-success text-success-content" : "bg-error text-error-content"}`}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4">
        {resultat.ok ? (
          <>
            <ResultatScan statut="accepte" detail={resultat.nom} complement={t("verifiez")} />
            <p className="text-center font-titre font-semibold">
              {resultat.restants === null ? (
                <span className="text-titre">{t("illimite")}</span>
              ) : (
                <>
                  <span className="block text-geant tabular-nums">{resultat.restants}</span>
                  <span className="text-sous-titre">{t("restants", { n: resultat.restants, total: resultat.total ?? 0 })}</span>
                </>
              )}
            </p>
          </>
        ) : "erreur" in resultat ? (
          <ResultatScan statut="refuse" detail={t(`erreurs.${resultat.erreur}`)} complement={t(`erreurs.${resultat.erreur}Suite`)} />
        ) : (
          <ResultatScan
            statut="refuse"
            detail={resultat.quand ? t(`refus.${resultat.motif}Quand` as "refus.expireQuand", { quand: resultat.quand }) : t(`refus.${resultat.motif}`)}
            complement={[resultat.nom, t(`suite.${resultat.motif}`)].filter(Boolean).join(". ")}
          />
        )}
      </div>
      <div className="mx-auto flex w-full max-w-md flex-col gap-2">
        <button type="button" onClick={onSuivant} autoFocus className="btn w-full border-0 bg-success-content btn-lg font-titre text-base-content" data-theme="fadidi">
          {suivant}
        </button>
        {resultat.ok && (
          <Link href="/today" className="flex min-h-12 items-center justify-center font-semibold underline">
            {t("annulerCeRepas")}
          </Link>
        )}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { Pastille } from "@/components/ui/pastille";
import { ResultatScan } from "@/components/ui/resultat-scan";
import type { ResultatScanner } from "./envoyer-scan";

/** Résultat d'un repas, en vert ou rouge sur tout l'écran (F-21). Commun au scanner et à la recherche. */
export function ResultatPleinEcran({ resultat, suivant, onSuivant }: { resultat: ResultatScanner; suivant: string; onSuivant: () => void }) {
  const t = useTranslations("scan");
  const fond = resultat.ok === "attente" ? "bg-accent text-accent-content" : resultat.ok ? "bg-success text-success-content" : "bg-error text-error-content";
  return (
    <div className={`fixed inset-0 z-10 flex flex-col justify-between gap-4 overflow-y-auto p-4 ${fond}`}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4">
        {resultat.ok === "attente" ? (
          <ResultatScan statut="attente" detail={t("file.garde")} complement={resultat.dejaVuA ? t("file.dejaVu", { heure: resultat.dejaVuA }) : t("file.gardeSuite")} />
        ) : resultat.ok ? (
          <>
            <ResultatScan statut="accepte" detail={resultat.nom} complement={t(resultat.photo ? "verifiez" : "sansPhoto")} illustration={resultat.photo && <Pastille nom={resultat.nom} photo={resultat.photo} geante />} />
            {resultat.plat && (
              <p className="rounded-bloc bg-success-content p-4 text-center text-base-content" data-theme="fadidi">
                <span className="block text-petit">{t("platChoisi")}</span>
                <span className="block font-titre text-titre font-semibold break-words">{resultat.plat}</span>
              </p>
            )}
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
            {resultat.doit && (
              <p className="flex items-center justify-center gap-2 text-center text-corps">
                <Info aria-hidden size={18} className="shrink-0" />
                {t("rappelPaiement")}
              </p>
            )}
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
        {resultat.ok === true && (
          <Link href="/today" className="flex min-h-12 items-center justify-center font-semibold underline">
            {t("annulerCeRepas")}
          </Link>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Confirmation } from "@/lib/scan/confirmation";
import { ResultatScan } from "@/components/ui/resultat-scan";

const RYTHME_MS = 2500;
/** Page laissée ouverte : on demande moins souvent, pour la batterie et le forfait. */
const RYTHME_LENT_MS = 15_000;
const PASSAGE_LENT_MS = 3 * 60_000;

/** « Repas validé, reste 14 » : s'affiche tout seul sur le téléphone du client après le scan (F-04). */
export function ConfirmationRepas() {
  const t = useTranslations("confirmation");
  const router = useRouter();
  const [repas, setRepas] = useState<Confirmation | null>(null);

  useEffect(() => {
    let actif = true;
    let minuterie: ReturnType<typeof setTimeout>;
    /** Undefined : première lecture. Un repas validé avant l'ouverture de la page n'est pas annoncé. */
    let vu: string | null | undefined;
    const depart = Date.now();

    async function demander() {
      if (!document.hidden && navigator.onLine) {
        try {
          const reponse = await fetch("/api/confirmation", { cache: "no-store" });
          if (!actif) return;
          if (reponse.ok) {
            const dernier = (await reponse.json()) as Confirmation | null;
            if (!actif) return;
            if (dernier && vu !== undefined && dernier.repasId !== vu) setRepas(dernier);
            vu = dernier?.repasId ?? vu ?? null;
          }
        } catch {
          // Pas de réseau : le QR marche quand même, on redemandera.
        }
      }
      if (actif) minuterie = setTimeout(demander, Date.now() - depart < PASSAGE_LENT_MS ? RYTHME_MS : RYTHME_LENT_MS);
    }
    void demander();
    return () => {
      actif = false;
      clearTimeout(minuterie);
    };
  }, []);

  if (!repas) return null;
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-center gap-4 overflow-y-auto bg-success p-4 text-success-content">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <ResultatScan statut="accepte" detail={repas.restants === null ? t("illimite") : t("reste", { n: repas.restants })} complement={t("chez", { restaurant: repas.restaurant })} />
        <button
          type="button"
          autoFocus
          data-theme="fadidi"
          className="btn w-full border-0 bg-success-content btn-lg font-titre text-base-content"
          onClick={() => {
            setRepas(null);
            router.refresh();
          }}
        >
          {t("fermer")}
        </button>
      </div>
    </div>
  );
}

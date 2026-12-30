"use client";

import { CircleCheck, CircleX, CloudOff, Hourglass } from "lucide-react";
import { useTranslations } from "next-intl";
import { formaterHeure } from "@/lib/format";
import type { ScanGarde } from "@/lib/hors-ligne/file";
import { Bouton } from "@/components/ui/bouton";
import { useFileScans } from "../file-scans";

const ICONES = { attente: Hourglass, valide: CircleCheck, deja: CircleCheck, refuse: CircleX } as const;

/** Scans faits sans réseau : ceux qui attendent, puis la réponse finale de chacun (F-22, cahier 7.2). */
export function ScansGardes() {
  const t = useTranslations("scan");
  const { scans, enLigne, deconnecte, effacerFinis } = useFileScans();
  const nombre = (etat: ScanGarde["etat"]) => scans.filter((s) => s.etat === etat).length;
  const attente = nombre("attente");
  const refuses = nombre("refuse");
  const valides = nombre("valide") + nombre("deja");

  if (scans.length === 0) {
    return enLigne ? null : (
      <p role="status" className="flex animate-apparaitre items-center gap-3 rounded-box bg-surface p-4">
        <CloudOff aria-hidden size={22} className="shrink-0" />
        {t("file.horsLigne")}
      </p>
    );
  }

  const resume = [attente > 0 && t("file.attente", { n: attente }), valides > 0 && t("file.valides", { n: valides }), refuses > 0 && t("file.refuses", { n: refuses })].filter(Boolean).join(" · ");
  return (
    <details className={`animate-apparaitre rounded-box ${refuses > 0 ? "bg-error text-error-content" : "bg-accent text-accent-content"}`}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 p-4 font-semibold">
        {refuses > 0 ? <CircleX aria-hidden size={22} className="shrink-0" /> : attente > 0 ? <CloudOff aria-hidden size={22} className="shrink-0" /> : <CircleCheck aria-hidden size={22} className="shrink-0" />}
        <span role="status" className="min-w-0 flex-1">
          {resume}
        </span>
        <span className="text-petit underline">{t("file.voir")}</span>
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <p className="text-petit">{t(deconnecte ? "file.deconnecte" : attente > 0 ? "file.aide" : "file.fini")}</p>
        <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {scans.toReversed().map((s) => {
            const Icone = ICONES[s.etat];
            return (
              <li key={s.cle} className="flex items-start gap-3">
                <Icone aria-hidden size={20} className="mt-0.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="font-semibold break-words">{s.nom ?? t("file.inconnu")}</span>
                  <span className="block text-petit">
                    {s.etat === "refuse" && s.motif
                      ? s.quand
                        ? t(`refus.${s.motif}Quand` as "refus.expireQuand", { quand: s.quand })
                        : t(`refus.${s.motif}`)
                      : t(`file.etats.${s.etat === "refuse" ? "deja" : s.etat}`)}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{formaterHeure(new Date(s.scanneLe))}</span>
              </li>
            );
          })}
        </ul>
        {valides + refuses > 0 && (
          <Bouton variante="secondaire" className="self-start" onClick={() => void effacerFinis()}>
            {t("file.effacer")}
          </Bouton>
        )}
      </div>
    </details>
  );
}

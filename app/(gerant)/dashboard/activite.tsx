"use client";

import { useState } from "react";
import { HandPlatter, TrendingUp, Trophy, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { formaterFcfa, formaterJourCourt, formaterJourSemaine, formaterNombre } from "@/lib/format";
import { moyenneParJourServi, somme } from "@/lib/stats/calculs";
import { CourbeJours } from "@/components/ui/graphiques";
import { Segments } from "@/components/ui/segments";
import { TitreSection } from "@/components/ui/titre-section";

/** Jour en texte ISO : ce composant reçoit ses données du serveur. */
type Jour = { jour: string; repas: number; encaisse: number };

/** Grande courbe : repas ou encaissements, sur 7 ou 30 jours. Tout est déjà là, le changement est immédiat. */
export function Activite({ serie }: { serie: Jour[] }) {
  const t = useTranslations("tableau");
  const [mesure, setMesure] = useState<"repas" | "encaisse">("repas");
  const [periode, setPeriode] = useState<"7" | "30">("30");

  const jours = serie.slice(-Number(periode)).map((j) => ({ ...j, jour: new Date(j.jour) }));
  const lire = (n: number) => (mesure === "repas" ? t("repas", { n }) : formaterFcfa(n));
  // Aujourd'hui n'est pas fini : il ne compte pas dans la moyenne.
  const moyenne = mesure === "repas" ? moyenneParJourServi(jours.slice(0, -1)) : null;
  const meilleur = jours.reduce((a, b) => (b[mesure] > a[mesure] ? b : a));

  return (
    <div className="flex flex-col gap-5">
      <TitreSection
        icone={<TrendingUp size={20} />}
        titre={t("activite")}
        aide={t("activiteAide", { n: periode })}
        action={
          <div className="flex flex-wrap gap-2">
            <Segments
              label={t("mesure")}
              choisi={mesure}
              onChoisir={setMesure}
              options={[
                { valeur: "repas", texte: t("mesures.repas"), icone: <HandPlatter aria-hidden size={18} /> },
                { valeur: "encaisse", texte: t("mesures.encaisse"), icone: <Wallet aria-hidden size={18} /> },
              ]}
            />
            <Segments
              label={t("periode")}
              choisi={periode}
              onChoisir={setPeriode}
              options={[
                { valeur: "7", texte: t("jours", { n: 7 }) },
                { valeur: "30", texte: t("jours", { n: 30 }) },
              ]}
            />
          </div>
        }
      />

      <div aria-live="polite" className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <p className="font-titre text-titre font-semibold tabular-nums">{lire(somme(jours.map((j) => j[mesure])))}</p>
        {moyenne !== null && <p className="text-petit text-texte-doux">{t("moyenne", { n: moyenne })}</p>}
        {meilleur[mesure] > 0 && (
          <p className="flex items-center gap-1.5 text-petit text-texte-doux">
            <Trophy aria-hidden size={16} />
            {t("meilleur", { jour: formaterJourSemaine(meilleur.jour), valeur: lire(meilleur[mesure]) })}
          </p>
        )}
      </div>

      <div aria-hidden className="h-72">
        <CourbeJours
          moyenne={moyenne}
          points={jours.map((j) => ({ cle: j.jour.toISOString(), court: formaterJourCourt(j.jour), titre: formaterJourSemaine(j.jour), detail: lire(j[mesure]), valeur: j[mesure] }))}
        />
      </div>

      <details>
        <summary className="btn btn-ghost list-none">{t("voirTableau")}</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-petit text-texte-doux">
              <th scope="col" className="py-1.5 text-left font-normal">{t("jour")}</th>
              <th scope="col" className="py-1.5 text-right font-normal">{t("mesures.repas")}</th>
              <th scope="col" className="py-1.5 text-right font-normal">{t("mesures.encaisse")}</th>
            </tr>
          </thead>
          <tbody>
            {jours.toReversed().map((j) => (
              <tr key={j.jour.toISOString()} className="border-t border-ligne">
                <td className="py-1.5 first-letter:uppercase">{formaterJourSemaine(j.jour)}</td>
                <td className="py-1.5 text-right font-semibold tabular-nums">{formaterNombre(j.repas)}</td>
                <td className="py-1.5 text-right tabular-nums">{formaterFcfa(j.encaisse)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

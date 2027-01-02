import { CalendarDays, CirclePause, HandCoins, Utensils } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { lireAccueil } from "@/lib/abonnements/client";
import { aujourdhui } from "@/lib/dates";
import { formaterFcfa, formaterJour } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { JetonsRepas } from "@/components/ui/jetons-repas";

type Abonnement = Awaited<ReturnType<typeof lireAccueil>>["actifs"][number];

const JOUR_MS = 24 * 60 * 60 * 1000;
const BIENTOT = 5;

/** Un abonnement en cours, sur fond vert : repas restants en grand, date de fin et repas du jour. */
export async function CarteAbonnement({ abonnement: a, renouvele }: { abonnement: Abonnement; renouvele: boolean }) {
  const t = await getTranslations("accueilClient");
  const jours = Math.round((a.dateFin.getTime() - aujourdhui().getTime()) / JOUR_MS);
  const faits = [
    { Icone: CalendarDays, libelle: t("valable"), valeur: formaterJour(a.dateFin), suite: a.joursGagnes > 0 ? t("joursGagnes", { n: a.joursGagnes }) : null },
    { Icone: Utensils, libelle: t("aujourdhui"), valeur: t("prisSur", { n: a.repasDuJour, max: a.maxParJour }), suite: null },
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 font-titre text-corps font-semibold break-words">{a.nomFormule}</h2>
        {a.pause && <Badge ton="ambre">{t("enPause", { date: formaterJour(a.pause.dateFin) })}</Badge>}
        {!a.pause && jours <= BIENTOT && !renouvele && <Badge ton="ambre">{t("bientotFini", { n: jours })}</Badge>}
      </div>
      {a.repasRestants !== null && a.nombreRepas !== null ? (
        <>
          <p className="flex items-end gap-3 font-titre font-semibold">
            <span className="text-geant text-accent tabular-nums">{a.repasRestants}</span>
            <span className="pb-2 text-sous-titre">{t("restants", { n: a.repasRestants, total: a.nombreRepas })}</span>
          </p>
          <JetonsRepas restants={a.repasRestants} total={a.nombreRepas} />
        </>
      ) : (
        <p className="font-titre text-titre font-semibold text-accent">{t("illimite")}</p>
      )}
      <dl className="grid grid-cols-2 gap-3">
        {faits.map(({ Icone, libelle, valeur, suite }) => (
          <div key={libelle} className="flex flex-col gap-0.5 rounded-box bg-surface p-3">
            <dt className="flex items-center gap-1.5 text-petit text-texte-doux">
              <Icone aria-hidden size={16} className="shrink-0" />
              {libelle}
            </dt>
            <dd className="font-titre font-semibold">
              {valeur}
              {suite && <span className="block text-petit font-normal text-texte-doux">{suite}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {a.pauseAVenir && (
        <p className="flex items-center gap-2">
          <CirclePause aria-hidden size={18} className="shrink-0" />
          {t("pauseAVenir", { debut: formaterJour(a.pauseAVenir.dateDebut), fin: formaterJour(a.pauseAVenir.dateFin) })}
        </p>
      )}
      {a.reste > 0 && (
        <p className="flex items-center gap-2">
          <HandCoins aria-hidden size={18} className="shrink-0" />
          {t("reste", { montant: formaterFcfa(a.reste) })}
        </p>
      )}
    </div>
  );
}

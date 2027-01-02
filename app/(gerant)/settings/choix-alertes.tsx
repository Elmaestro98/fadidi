"use client";

import { useState, useTransition } from "react";
import { ListChecks } from "lucide-react";
import { useTranslations } from "next-intl";
import type { TypeAlerte } from "@prisma/client";
import { Carte } from "@/components/ui/carte";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";
import { choisirAlertes } from "./notifications";

const ALERTES = ["BILAN", "ABONNEMENTS", "MENU", "RYTHME"] as const satisfies readonly TypeAlerte[];

/** Un interrupteur par message, enregistré aussitôt. */
export function ChoixAlertes({ enregistrees }: { enregistrees: TypeAlerte[] }) {
  const t = useTranslations("reglages.alertes");
  const [choisies, setChoisies] = useState(enregistrees);
  const [erreur, setErreur] = useState(false);
  const [enCours, demarrer] = useTransition();

  const basculer = (alerte: TypeAlerte) => {
    const avant = choisies;
    const apres = avant.includes(alerte) ? avant.filter((a) => a !== alerte) : [...avant, alerte];
    setErreur(false);
    setChoisies(apres);
    demarrer(async () => {
      await choisirAlertes(apres).catch(() => {
        setChoisies(avant);
        setErreur(true);
      });
    });
  };

  return (
    <Carte grande as="section" className="flex flex-col gap-4">
      <TitreSection icone={<ListChecks size={20} />} titre={t("titre")} aide={t("aide")} />
      <ul className="flex flex-col divide-y divide-ligne">
        {ALERTES.map((a) => (
          <li key={a}>
            <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-3">
              <span className="min-w-0">
                <span className="block font-semibold">{t(`${a}.nom`)}</span>
                <span className="block text-petit text-texte-doux">{t(`${a}.aide`)}</span>
              </span>
              <input type="checkbox" checked={choisies.includes(a)} disabled={enCours} onChange={() => basculer(a)} className="toggle shrink-0" />
            </label>
          </li>
        ))}
      </ul>
      {erreur && <Message ton="erreur">{t("reseau")}</Message>}
    </Carte>
  );
}

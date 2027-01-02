import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterDate } from "@/lib/format";
import { DEBUT_PREVU, DUREE_PREVUE, HORAIRES_RAMADAN } from "@/lib/ramadan/regles";
import { lirePeriodeOuverte } from "@/lib/ramadan/service";
import { Badge } from "@/components/ui/badge";
import { AnnulerRamadan, FormulaireRamadan } from "./formulaire-ramadan";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("ramadan") };
}

/** Mode Ramadan : dates et horaires de la période (F-53). */
export default async function RamadanPage() {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("ramadan");
  const periode = await lirePeriodeOuverte(restaurant.id);
  const auj = aujourdhui();
  const debut = periode?.dateDebut ?? (DEBUT_PREVU >= auj ? DEBUT_PREVU : auj);
  const service = (c: "MIDI" | "SOIR") => ({ ...(periode?.horaires[c] ?? HORAIRES_RAMADAN[c]), servi: !periode || periode.horaires[c] !== null });

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col items-start gap-2">
          <h1 className="text-titre">{t("titre")}</h1>
          <p className="text-texte-doux">{periode ? t("periode", { debut: formaterDate(periode.dateDebut), fin: formaterDate(periode.dateFin) }) : t("aide")}</p>
          <Badge ton={periode && periode.dateDebut <= auj ? "ambre" : "neutre"}>{t(!periode ? "etats.inactif" : periode.dateDebut <= auj ? "etats.enCours" : "etats.aVenir")}</Badge>
        </div>
        {periode && <AnnulerRamadan id={periode.id} />}
      </header>
      <FormulaireRamadan
        key={periode?.id ?? "nouvelle"}
        valeurs={{
          debut: ecrireJour(debut),
          fin: ecrireJour(periode?.dateFin ?? ajouterJours(debut, DUREE_PREVUE - 1)),
          services: { MIDI: service("MIDI"), SOIR: service("SOIR") },
        }}
      />
    </div>
  );
}

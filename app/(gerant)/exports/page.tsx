import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { FormulaireExport, type Periode } from "./formulaire-export";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("exports") };
}

/** Exports PDF et Excel : repas, encaissements, abonnés (F-48). */
export default async function ExportsPage() {
  await exigerEquipe("gerant");
  const t = await getTranslations("exports");
  const { exports, ui } = await getMessages();
  const auj = aujourdhui();
  const debutMois = new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth(), 1));
  const finMoisDernier = ajouterJours(debutMois, -1);
  const periodes: Periode[] = [
    { cle: "mois", debut: ecrireJour(debutMois), fin: ecrireJour(auj) },
    { cle: "moisDernier", debut: ecrireJour(new Date(Date.UTC(finMoisDernier.getUTCFullYear(), finMoisDernier.getUTCMonth(), 1))), fin: ecrireJour(finMoisDernier) },
    { cle: "semaine", debut: ecrireJour(ajouterJours(auj, -6)), fin: ecrireJour(auj) },
  ];
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-titre">{t("titre")}</h1>
        <p className="text-texte-doux">{t("aide")}</p>
      </header>
      <NextIntlClientProvider messages={{ exports, ui }}>
        <FormulaireExport periodes={periodes} aujourdhui={ecrireJour(auj)} />
      </NextIntlClientProvider>
    </div>
  );
}

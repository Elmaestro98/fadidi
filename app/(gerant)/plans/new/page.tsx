import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { FormulaireFormule, VALEURS_PAR_DEFAUT } from "../formulaire-formule";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("formules");
  return { title: t("titreNouvelle") };
}

export default async function NouvelleFormulePage() {
  await exigerEquipe("gerant");
  const t = await getTranslations("formules");
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titre">{t("titreNouvelle")}</h1>
      <FormulaireFormule id={null} valeurs={VALEURS_PAR_DEFAUT} />
    </div>
  );
}

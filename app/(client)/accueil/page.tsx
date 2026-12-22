import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EcranVide } from "@/components/ecran-vide";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("accueilClient") };
}

export default async function Page() {
  const t = await getTranslations();
  return <EcranVide titre={t("pages.accueilClient")} message={t("commun.bientot", { lot: 5 })} />;
}

import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";
import { Ambiance } from "@/components/ui/ambiance";
import { FormulaireLien } from "./formulaire-lien";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("recevoirLien");
  return { title: t("titre"), robots: { index: false } };
}

/** « Recevoir mon lien » : pour un client qui a changé de téléphone ou s'est déconnecté (F-13). */
export default async function RecevoirLienPage() {
  const t = await getTranslations("recevoirLien");
  return (
    <Ambiance nom="marque" as="main" className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <Logo variante="creme" largeur={160} priority />
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-titre">{t("titre")}</h1>
          <p>{t("aide")}</p>
        </div>
        <FormulaireLien
          textes={{ telephone: t("telephone"), demander: t("demander"), numero: t("numero"), reseau: t("reseau"), faite: t("faite"), faiteAide: t("faiteAide") }}
        />
        <Link href="/sign-in" className="flex min-h-11 items-center justify-center font-semibold underline">
          {t("equipe")}
        </Link>
      </div>
    </Ambiance>
  );
}

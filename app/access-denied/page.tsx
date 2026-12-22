import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("accesRefuse") };
}

export default async function AccesRefusePage() {
  const t = await getTranslations();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <ShieldX aria-hidden size={48} className="text-error" />
      <h1 className="text-titre">{t("accesRefuse.titre")}</h1>
      <p className="text-texte-doux">{t("accesRefuse.message")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-ghost">
          {t("accesRefuse.retour")}
        </Link>
        <BoutonDeconnexion label={t("compte.deconnexion")} />
      </div>
    </main>
  );
}

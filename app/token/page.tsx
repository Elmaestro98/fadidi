import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";
import { ConnexionParJeton } from "./connexion-par-jeton";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("connexion") };
}

// Page ouverte par le QR de connexion du comptoir (cahier, section 4.7) : connexion sans rien saisir.
export default async function JetonPage() {
  const t = await getTranslations("connexion");
  const textes = {
    enCours: t("jetonEnCours"),
    invalide: t("jetonInvalide"),
    invalideAide: t("jetonInvalideAide"),
    absent: t("jetonAbsent"),
  };
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-primary p-6 text-center text-primary-content">
      <Logo variante="creme" largeur={160} priority />
      <Suspense fallback={<p aria-live="polite">{textes.enCours}</p>}>
        <ConnexionParJeton textes={textes} />
      </Suspense>
    </main>
  );
}

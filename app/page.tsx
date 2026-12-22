import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";
import { Ambiance } from "@/components/ui/ambiance";
import { Bouton } from "@/components/ui/bouton";

// Page d'accueil provisoire. Connecté : on va dans son espace. Sinon : bouton de connexion.
// Le site public des maquettes (site/01-site-public.html) la remplacera.
export default async function Home() {
  const { userId } = await auth();
  if (userId) redirect("/after-sign-in");

  const t = await getTranslations("accueil");
  return (
    <Ambiance nom="marque" as="main" className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <Logo variante="creme" largeur={220} priority />
      <p className="text-center text-sous-titre">{t("titre")}</p>
      <Bouton href="/sign-in" taille="grand">
        {t("seConnecter")}
      </Bouton>
    </Ambiance>
  );
}

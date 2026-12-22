import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";

// Page d'accueil provisoire. Connecté : on va dans son espace. Sinon : bouton de connexion.
// Le site public des maquettes (site/01-site-public.html) la remplacera.
export default async function Home() {
  const { userId } = await auth();
  if (userId) redirect("/after-sign-in");

  const t = await getTranslations("accueil");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-primary p-6 text-primary-content">
      <Logo variante="creme" largeur={220} priority />
      <p className="text-center text-lg">{t("titre")}</p>
      <Link href="/sign-in" className="btn btn-accent font-titre font-semibold">
        {t("seConnecter")}
      </Link>
    </main>
  );
}

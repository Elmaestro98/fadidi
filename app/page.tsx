import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";

// Page d'accueil provisoire : accès aux 5 espaces en attendant la connexion (lot 2).
// Le site public des maquettes (site/01-site-public.html) la remplacera.
export default async function Home() {
  const t = await getTranslations();
  const espaces = [
    { href: "/accueil", label: t("espaces.client") },
    { href: "/scanner", label: t("espaces.serveur") },
    { href: "/cuisine", label: t("espaces.cuisine") },
    { href: "/tableau-de-bord", label: t("espaces.gerant") },
    { href: "/admin", label: t("espaces.admin") },
  ];

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-primary p-6 text-primary-content">
      <Logo variante="creme" largeur={220} priority />
      <p className="text-center text-lg">{t("accueil.titre")}</p>
      <nav aria-label={t("accueil.espaces")} className="flex flex-wrap justify-center gap-3">
        {espaces.map((espace) => (
          <Link key={espace.href} href={espace.href} className="btn btn-accent font-titre font-semibold">
            {espace.label}
          </Link>
        ))}
      </nav>
      <p className="max-w-sm text-center text-sm opacity-80">{t("accueil.provisoire")}</p>
    </main>
  );
}

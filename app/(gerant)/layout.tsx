import Link from "next/link";
import { CalendarOff, ChefHat, Download, IdCard, LayoutDashboard, MoonStar, Plus, Settings, Smartphone, Users, Utensils } from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { Compte } from "@/components/nav/compte";
import { MenuLateral } from "@/components/nav/menu-lateral";

// Espace gérant, réservé au rôle GERANT du restaurant actif. Le menu (F-49) est avancé de la V2 ; la cuisine attend.
export default async function GerantLayout({ children }: { children: React.ReactNode }) {
  const { utilisateur, restaurant, role } = await exigerEquipe("gerant");
  const t = await getTranslations();
  // Seuls les textes des formulaires du gérant partent dans le navigateur, pas tout le fichier.
  const { abonne, annulation, connexionClient, correction, encaissement, fermetures, formules, lienClient, menu, pause, personnel, photoClient, ramadan, reconnexion, reglages, reprise, ui, vente } = await getMessages();
  const icone = { "aria-hidden": true, size: 20 } as const;
  const liens = [
    { href: "/dashboard", label: t("navGerant.tableauDeBord"), icone: <LayoutDashboard {...icone} /> },
    { href: "/subscribers", label: t("navGerant.abonnes"), icone: <Users {...icone} /> },
    { href: "/connections", label: t("navGerant.reconnexion"), icone: <Smartphone {...icone} /> },
    { href: "/plans", label: t("navGerant.formules"), icone: <Utensils {...icone} /> },
    { href: "/menu", label: t("navGerant.menu"), icone: <ChefHat {...icone} /> },
    { href: "/closures", label: t("navGerant.fermetures"), icone: <CalendarOff {...icone} /> },
    { href: "/ramadan", label: t("navGerant.ramadan"), icone: <MoonStar {...icone} /> },
    { href: "/staff", label: t("navGerant.personnel"), icone: <IdCard {...icone} /> },
    { href: "/exports", label: t("navGerant.exports"), icone: <Download {...icone} /> },
    { href: "/settings", label: t("navGerant.reglages"), icone: <Settings {...icone} /> },
  ];

  const vendre = (
    <Link href="/subscriptions/new" className="btn btn-primary h-13 font-titre font-semibold">
      <Plus aria-hidden size={20} strokeWidth={2.25} />
      {t("navGerant.vendre")}
    </Link>
  );

  const compte = (
    <Compte titre={restaurant.nom} logo={restaurant.logoUrl} nom={utilisateur.nom} role={t(`roles.${role}`)} libelleDeconnexion={t("compte.deconnexion")} />
  );

  return (
    <MenuLateral label={t("navGerant.label")} liens={liens} action={vendre} compte={compte}>
      <NextIntlClientProvider messages={{ abonne, annulation, connexionClient, correction, encaissement, fermetures, formules, lienClient, menu, pause, personnel, photoClient, ramadan, reconnexion, reglages, reprise, ui, vente }}>{children}</NextIntlClientProvider>
    </MenuLateral>
  );
}

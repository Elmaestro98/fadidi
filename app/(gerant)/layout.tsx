import Link from "next/link";
import { CalendarOff, Download, IdCard, LayoutDashboard, Plus, Settings, Users, Utensils } from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { Compte } from "@/components/nav/compte";
import { MenuLateral } from "@/components/nav/menu-lateral";

// Espace gérant, réservé au rôle GERANT du restaurant actif. « Menu et cuisine » (V2) n'apparaît pas en V1.
export default async function GerantLayout({ children }: { children: React.ReactNode }) {
  const { utilisateur, restaurant, role } = await exigerEquipe("gerant");
  const t = await getTranslations();
  // Seuls les textes des formulaires du gérant partent dans le navigateur, pas tout le fichier.
  const { connexionClient, correction, fermetures, formules, personnel, reglages, ui, vente } = await getMessages();
  const icone = { "aria-hidden": true, size: 20 } as const;
  const liens = [
    { href: "/dashboard", label: t("navGerant.tableauDeBord"), icone: <LayoutDashboard {...icone} /> },
    { href: "/subscribers", label: t("navGerant.abonnes"), icone: <Users {...icone} /> },
    { href: "/plans", label: t("navGerant.formules"), icone: <Utensils {...icone} /> },
    { href: "/closures", label: t("navGerant.fermetures"), icone: <CalendarOff {...icone} /> },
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
    <Compte titre={restaurant.nom} nom={utilisateur.nom} role={t(`roles.${role}`)} libelleDeconnexion={t("compte.deconnexion")} />
  );

  return (
    <MenuLateral label={t("navGerant.label")} liens={liens} action={vendre} compte={compte}>
      <NextIntlClientProvider messages={{ connexionClient, correction, fermetures, formules, personnel, reglages, ui, vente }}>{children}</NextIntlClientProvider>
    </MenuLateral>
  );
}

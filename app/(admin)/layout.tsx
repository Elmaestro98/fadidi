import { Building2, LayoutDashboard, ScrollText } from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { Compte } from "@/components/nav/compte";
import { MenuLateral } from "@/components/nav/menu-lateral";

// Espace super-admin (lot 8), réservé aux fiches marquées estSuperAdmin. Même gabarit que le gérant.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await exigerSuperAdmin();
  const t = await getTranslations();
  const { admin, ui } = await getMessages();
  const icone = { "aria-hidden": true, size: 20 } as const;
  const liens = [
    { href: "/admin", label: t("navAdmin.vueGlobale"), icone: <LayoutDashboard {...icone} />, exact: true },
    { href: "/admin/restaurants", label: t("navAdmin.restaurants"), icone: <Building2 {...icone} /> },
    { href: "/admin/audit", label: t("navAdmin.journal"), icone: <ScrollText {...icone} /> },
  ];
  const compte = (
    <Compte titre={t("app.nom")} nom={utilisateur.nom} role={t("espaces.admin")} libelleDeconnexion={t("compte.deconnexion")} />
  );
  return (
    <MenuLateral label={t("navAdmin.label")} liens={liens} compte={compte}>
      <NextIntlClientProvider messages={{ admin, ui }}>{children}</NextIntlClientProvider>
    </MenuLateral>
  );
}

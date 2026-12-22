import { Building2, LayoutDashboard } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MenuLateral } from "@/components/nav/menu-lateral";

// Espace super-admin (lot 8). Pas encore dessiné : même gabarit que le gérant.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("navAdmin");
  const icone = { "aria-hidden": true, size: 20 } as const;
  const liens = [
    { href: "/admin", label: t("vueGlobale"), icone: <LayoutDashboard {...icone} />, exact: true },
    { href: "/admin/restaurants", label: t("restaurants"), icone: <Building2 {...icone} /> },
  ];
  return (
    <MenuLateral label={t("label")} liens={liens}>
      {children}
    </MenuLateral>
  );
}

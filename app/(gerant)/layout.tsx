import Link from "next/link";
import { CalendarOff, Download, IdCard, LayoutDashboard, Plus, Settings, Users, Utensils } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MenuLateral } from "@/components/nav/menu-lateral";

// Espace gérant. « Menu et cuisine » (V2) n'apparaît pas en V1.
export default async function GerantLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("navGerant");
  const icone = { "aria-hidden": true, size: 20 } as const;
  const liens = [
    { href: "/tableau-de-bord", label: t("tableauDeBord"), icone: <LayoutDashboard {...icone} /> },
    { href: "/abonnes", label: t("abonnes"), icone: <Users {...icone} /> },
    { href: "/formules", label: t("formules"), icone: <Utensils {...icone} /> },
    { href: "/fermetures", label: t("fermetures"), icone: <CalendarOff {...icone} /> },
    { href: "/personnel", label: t("personnel"), icone: <IdCard {...icone} /> },
    { href: "/exports", label: t("exports"), icone: <Download {...icone} /> },
    { href: "/reglages", label: t("reglages"), icone: <Settings {...icone} /> },
  ];

  const vendre = (
    <Link href="/abonnements/nouveau" className="btn btn-primary h-13 font-titre font-semibold">
      <Plus aria-hidden size={20} strokeWidth={2.25} />
      {t("vendre")}
    </Link>
  );

  return (
    <MenuLateral label={t("label")} liens={liens} action={vendre}>
      {children}
    </MenuLateral>
  );
}

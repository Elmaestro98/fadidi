import { History, House, QrCode, User } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LienNav } from "@/components/nav/lien-nav";

/** Barre de navigation du bas de l'espace client (maquettes client/*). */
export async function BarreClient() {
  const t = await getTranslations("navClient");
  const liens = [
    { href: "/accueil", label: t("accueil"), Icone: House },
    { href: "/mon-qr", label: t("monQr"), Icone: QrCode },
    { href: "/historique", label: t("historique"), Icone: History },
    { href: "/profil", label: t("profil"), Icone: User },
  ];
  return (
    <nav aria-label={t("label")} className="fixed inset-x-0 bottom-0 mx-auto max-w-md px-4 pb-[max(14px,env(safe-area-inset-bottom))]">
      <div className="flex gap-1 rounded-3xl bg-surface p-1.5">
        {liens.map(({ href, label, Icone }) => (
          <LienNav key={href} href={href} variante="bas">
            <Icone aria-hidden size={24} />
            {label}
          </LienNav>
        ))}
      </div>
    </nav>
  );
}

import type { Metadata } from "next";
import { CloudOff } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Ambiance } from "@/components/ui/ambiance";
import { PagesDisponibles } from "./pages-disponibles";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sansReseau");
  return { title: t("titre") };
}

/** Page de secours, montrée par le service worker quand une page ne peut pas s'ouvrir sans réseau. */
export default async function SansReseauPage() {
  const t = await getTranslations("sansReseau");
  return (
    <Ambiance nom="marque" as="main" className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <CloudOff aria-hidden size={64} />
      <h1 className="text-titre">{t("titre")}</h1>
      <p className="max-w-sm">{t("message")}</p>
      <PagesDisponibles textes={{ "/my-qr": t("monQr"), "/scanner": t("scanner"), reessayer: t("reessayer") }} />
    </Ambiance>
  );
}

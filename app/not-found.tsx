import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Bouton } from "@/components/ui/bouton";

/** Adresse inconnue, ou fiche qui n'existe pas dans le restaurant de la session. */
export default async function PageIntrouvable() {
  const t = await getTranslations("introuvable");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <SearchX aria-hidden size={48} />
      <h1 className="text-titre">{t("titre")}</h1>
      <p className="max-w-sm text-texte-doux">{t("message")}</p>
      <Bouton href="/">{t("retour")}</Bouton>
    </main>
  );
}

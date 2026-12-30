"use client";

import { startTransition } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";

/** Panne pendant l'affichage d'une page. Le détail reste dans les journaux du serveur : ici, seulement sa référence. */
export default function ErreurPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("panne");
  const router = useRouter();
  return (
    <main role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <TriangleAlert aria-hidden size={48} className="text-error" />
      <h1 className="text-titre">{t("titre")}</h1>
      <p className="max-w-sm text-texte-doux">{t("message")}</p>
      <Bouton
        onClick={() =>
          // Les données sont relues sur le serveur, puis la page est réaffichée.
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        {t("reessayer")}
      </Bouton>
      {error.digest && <p className="text-petit text-texte-doux">{t("reference", { code: error.digest })}</p>}
    </main>
  );
}

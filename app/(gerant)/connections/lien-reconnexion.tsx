"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";

/** Adresse de « Recevoir mon lien » (/connect), la même pour tous les restaurants : à copier ou à ouvrir. */
export function LienReconnexion({ lien, lisible }: { lien: string; lisible: string }) {
  const t = useTranslations("reconnexion");
  const [copie, setCopie] = useState<"oui" | "echec" | null>(null);
  const copier = () =>
    navigator.clipboard.writeText(lien).then(
      () => setCopie("oui"),
      () => setCopie("echec"),
    );
  return (
    <Carte grande as="section" className="flex flex-col gap-4">
      <TitreSection icone={<Smartphone size={20} />} titre={t("page")} aide={t("aide")} />
      <p className="rounded-box bg-base-100 p-4 font-titre font-semibold break-all">{lisible}</p>
      {copie === "echec" && <Message ton="erreur">{t("copieImpossible")}</Message>}
      <div className="flex flex-wrap gap-2">
        <Bouton onClick={() => void copier()}>
          {copie === "oui" ? <Check aria-hidden size={20} /> : <Copy aria-hidden size={20} />}
          <span aria-live="polite">{t(copie === "oui" ? "copie" : "copier")}</span>
        </Bouton>
        <Bouton href="/connect" variante="discret">
          <ExternalLink aria-hidden size={18} />
          {t("ouvrir")}
        </Bouton>
      </div>
    </Carte>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";
import { publierPage } from "./actions";

type Props = { enLigne: boolean; lien: string; lienLisible: string; avecWhatsapp: boolean; visites: { total: number; image: number } };

/** Mise en ligne de la page publique, son lien et ses visites (cahier 4.6). */
export function PagePublique({ enLigne, lien, lienLisible, avecWhatsapp, visites }: Props) {
  const t = useTranslations("reglages.page");
  const [enCours, demarrer] = useTransition();
  const [copie, setCopie] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const changer = () =>
    demarrer(async () => {
      setErreur(null);
      await publierPage(!enLigne).catch(() => setErreur(t("reseau")));
    });
  const copier = () =>
    navigator.clipboard.writeText(lien).then(
      () => setCopie(true),
      () => setErreur(t("copieImpossible")),
    );

  return (
    <Carte grande as="section" className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <TitreSection icone={<Globe size={20} />} titre={t("titre")} aide={t("aide")} />
        <Badge ton={enLigne ? "succes" : "neutre"}>{t(enLigne ? "enLigne" : "horsLigne")}</Badge>
      </div>
      {enLigne && (
        <>
          <p className="rounded-box bg-base-100 p-4 font-titre font-semibold break-all">{lienLisible}</p>
          <p>{t("visites", { n: visites.total, image: visites.image })}</p>
        </>
      )}
      {!avecWhatsapp && <Message>{t("sansWhatsapp")}</Message>}
      {erreur && <Message ton="erreur">{erreur}</Message>}
      <div className="flex flex-wrap gap-2">
        {enLigne && (
          <>
            <Bouton onClick={() => void copier()}>
              {copie ? <Check aria-hidden size={20} /> : <Copy aria-hidden size={20} />}
              <span aria-live="polite">{t(copie ? "copie" : "copier")}</span>
            </Bouton>
            <Bouton href={lien} variante="discret">
              <ExternalLink aria-hidden size={18} />
              {t("voir")}
            </Bouton>
          </>
        )}
        <Bouton variante={enLigne ? "discret" : "principal"} chargement={enCours} onClick={changer}>
          {t(enLigne ? "retirer" : "publier")}
        </Bouton>
      </div>
    </Carte>
  );
}

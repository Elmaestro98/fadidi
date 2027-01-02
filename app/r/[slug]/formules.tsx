import { Check, MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { formaterFcfa } from "@/lib/format";
import { meilleurPrix, prixParRepas } from "@/lib/public/regles";
import type { lireVitrine } from "@/lib/public/restaurant";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";

type Props = {
  formules: Awaited<ReturnType<typeof lireVitrine>>["formules"];
  /** Lien WhatsApp avec ce message ; null si le restaurant n'a pas donné de numéro. */
  ecrire: (texte: string) => string | null;
  restaurant: string;
};

/** Formules en vente, faciles à comparer : prix, prix d'un repas, ce qui est compris. */
export async function Formules({ formules, ecrire, restaurant }: Props) {
  const t = await getTranslations("pagePublique");
  const meilleure = meilleurPrix(formules);
  return (
    <section id="formules" className="flex scroll-mt-20 flex-col gap-5">
      <div>
        <h2 className="text-titre">{t("formules")}</h2>
        <p className="text-texte-doux">{t(ecrire("") ? "formulesAide" : "comptoir")}</p>
      </div>
      <ul className={`grid gap-4 ${formules.length === 1 ? "max-w-md" : "sm:grid-cols-2"} ${formules.length > 2 ? "bureau:grid-cols-3" : ""}`}>
        {formules.map((f) => {
          const prix = formaterFcfa(f.prixFcfa);
          const unitaire = prixParRepas(f);
          const lien = ecrire(t("messageFormule", { restaurant, formule: f.nom, prix }));
          const mise = f.id === meilleure;
          const compris = [
            f.nombreRepas === null ? t("illimite") : t("repas", { n: f.nombreRepas }),
            t(`services.${f.creneaux.length > 1 ? "LES_DEUX" : (f.creneaux[0] ?? "MIDI")}`),
            t("validite", { n: f.dureeJours }),
            t("maxParJour", { n: f.maxParJour }),
          ];
          return (
            <Carte key={f.id} grande as="li" className={`flex flex-col gap-5 border-3 ${mise ? "border-primary" : "border-transparent"}`}>
              <div className="flex flex-col items-start gap-1">
                {mise && <Badge ton="ambre">{t("meilleurPrix")}</Badge>}
                <h3 className="text-sous-titre break-words">{f.nom}</h3>
                <p className="font-titre text-titre font-semibold tabular-nums">{prix}</p>
                {unitaire && <p className="text-petit text-texte-doux">{t(unitaire.exact ? "parRepas" : "parRepasEnviron", { prix: formaterFcfa(unitaire.montant) })}</p>}
              </div>
              <ul className="flex flex-1 flex-col gap-2">
                {compris.map((texte) => (
                  <li key={texte} className="flex items-start gap-2.5">
                    <Check aria-hidden size={20} strokeWidth={3} className="mt-0.5 shrink-0" />
                    {texte}
                  </li>
                ))}
              </ul>
              {lien && (
                <Bouton href={lien} pleineLargeur>
                  <MessageCircle aria-hidden size={20} />
                  {t("prendre")}
                </Bouton>
              )}
            </Carte>
          );
        })}
      </ul>
    </section>
  );
}

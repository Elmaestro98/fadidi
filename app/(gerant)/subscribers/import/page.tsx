import type { Metadata } from "next";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { ArrowLeft, NotebookPen, QrCode } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lireReprises } from "@/lib/abonnements/reprise";
import { exigerEquipe } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterDate } from "@/lib/format";
import { formaterTelephone } from "@/lib/telephone";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { TitreSection } from "@/components/ui/titre-section";
import { EnvoyerLien } from "../../envoyer-lien";
import { FormulaireReprise } from "./formulaire-reprise";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("reprise") };
}

/** Recopier les abonnements commencés sur le cahier, avant Fadidi. */
export default async function ReprisePage() {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("reprise");
  const tPages = await getTranslations("pages");
  const [formules, { total, recents }] = await Promise.all([
    db.formule.findMany({ where: { restaurantId: restaurant.id, archiveeLe: null }, orderBy: { prixFcfa: "asc" }, select: { id: true, nom: true, prixFcfa: true, nombreRepas: true, dureeJours: true } }),
    lireReprises(restaurant.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-start gap-1">
        <Link href="/subscribers" className="flex min-h-11 items-center gap-2 font-semibold">
          <ArrowLeft aria-hidden size={18} />
          {tPages("abonnes")}
        </Link>
        <h1 className="text-titre">{tPages("reprise")}</h1>
        <p className="text-texte-doux">{t("sousTitre")}</p>
      </header>

      {formules.length === 0 ? (
        <Carte className="flex flex-col items-start gap-4">
          <p>{t("aucuneFormule")}</p>
          <Bouton href="/plans/new">{t("creerFormule")}</Bouton>
        </Carte>
      ) : (
        <FormulaireReprise cle={randomUUID()} aujourdhui={ecrireJour(aujourdhui())} formules={formules} />
      )}

      {total > 0 && (
        <Carte grande as="section" className="flex flex-col gap-3">
          <TitreSection icone={<NotebookPen size={20} />} titre={t("liste.titre", { n: total })} aide={t("liste.aide")} />
          <ul className="flex flex-col divide-y divide-ligne">
            {recents.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <Link href={`/subscribers/${a.client.id}`} className="font-semibold break-words underline-offset-4 hover:underline">
                    {a.client.nom}
                  </Link>
                  <p className="text-petit text-texte-doux">
                    {a.repasRestants === null
                      ? t("liste.illimite", { formule: a.nomFormule, fin: formaterDate(a.dateFin) })
                      : t("liste.detail", { formule: a.nomFormule, n: a.repasRestants, total: a.nombreRepas ?? 0, fin: formaterDate(a.dateFin) })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Bouton href={`/subscriptions/${a.id}/connect`} variante="discret">
                    <QrCode aria-hidden size={20} />
                    {t("liste.connecter")}
                  </Bouton>
                  {a.client.telephone && (
                    <EnvoyerLien clientId={a.client.id} nom={a.client.nom} telephone={formaterTelephone(a.client.telephone)} telephone2={a.client.telephone2 && formaterTelephone(a.client.telephone2)} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}

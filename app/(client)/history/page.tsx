import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ReceiptText } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lireHistorique } from "@/lib/abonnements/client";
import { exigerClient } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { ecrireJour, lireJour } from "@/lib/fermetures/validation";
import { formaterDate, formaterFcfa, formaterHeure, formaterJourSemaine, formaterMois } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("historique") };
}

/** Repas pris, mois par mois, et derniers paiements (F-05). */
export default async function HistoriquePage({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  const { utilisateur, restaurants } = await exigerClient();
  const t = await getTranslations("historique");
  const tPages = await getTranslations("pages");
  const tMoyens = await getTranslations("vente.moyens");

  const auj = aujourdhui();
  const moisCourant = new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth(), 1));
  const demande = lireJour(`${String((await searchParams).month)}-01`);
  // Une adresse mal formée ou un mois futur ramène au mois en cours.
  const mois = demande && demande < moisCourant ? demande : moisCourant;
  const voisin = (n: number) => `/history?month=${ecrireJour(new Date(Date.UTC(mois.getUTCFullYear(), mois.getUTCMonth() + n, 1))).slice(0, 7)}`;

  const { repas, paiements } = await lireHistorique(utilisateur.id, restaurants.map((r) => r.id), mois);
  const pris = repas.filter((r) => !r.annule).length;
  const plusieurs = restaurants.length > 1;
  const fleche = "flex size-12 items-center justify-center rounded-field bg-base-100";

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-titre">{tPages("historique")}</h1>

      <Carte grande as="section">
        <div className="flex items-center justify-between gap-2">
          <Link href={voisin(-1)} aria-label={t("moisPrecedent")} className={fleche}>
            <ChevronLeft aria-hidden size={20} />
          </Link>
          <div className="text-center">
            <h2 className="text-sous-titre first-letter:uppercase">{formaterMois(mois)}</h2>
            <p className="text-petit text-texte-doux">{t("pris", { n: pris })}</p>
          </div>
          {mois < moisCourant ? (
            <Link href={voisin(1)} aria-label={t("moisSuivant")} className={fleche}>
              <ChevronRight aria-hidden size={20} />
            </Link>
          ) : (
            <span className="size-12" />
          )}
        </div>
        {repas.length === 0 ? (
          <p className="pt-4 text-center text-texte-doux">{t("aucunRepas")}</p>
        ) : (
          <ul className="mt-2 flex flex-col divide-y divide-ligne">
            {repas.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block font-semibold first-letter:uppercase">{formaterJourSemaine(r.dateHeure)}</span>
                  <span className="block text-petit text-texte-doux">
                    {t(`creneaux.${r.creneau}`)}, {formaterHeure(r.dateHeure)}
                    {plusieurs && ` · ${r.restaurant.nom}`}
                  </span>
                </span>
                {r.annule && <Badge>{t("annule")}</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Carte>

      <Carte grande as="section">
        <h2 className="text-sous-titre">{t("paiements")}</h2>
        {paiements.length === 0 ? (
          <p className="mt-2 text-texte-doux">{t("aucunPaiement")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-ligne">
            {paiements.map((p) => {
              const rembourse = p.nature === "REMBOURSEMENT";
              return (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <ReceiptText aria-hidden size={22} className="shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{rembourse ? t("remboursement", { formule: p.abonnement.nomFormule }) : p.abonnement.nomFormule}</span>
                    <span className="block text-petit text-texte-doux">{[formaterDate(p.payeLe), tMoyens(p.moyen), plusieurs ? p.restaurant.nom : null].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="shrink-0 font-titre font-semibold tabular-nums">
                    {rembourse && "− "}
                    {formaterFcfa(p.montantFcfa)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Carte>
    </div>
  );
}

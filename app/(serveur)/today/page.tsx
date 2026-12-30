import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { formaterHeure } from "@/lib/format";
import { DELAI_ANNULATION_MS } from "@/lib/scan/motifs";
import { Installation } from "@/components/pwa/installation";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { AnnulerRepas } from "./annuler-repas";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("repasServis") };
}

/** Repas validés aujourd'hui par ce serveur (F-23), avec annulation dans les 5 minutes (F-24). */
export default async function RepasServisPage() {
  const { utilisateur, restaurant } = await exigerEquipe("serveur");
  const t = await getTranslations("repasServis");
  const auj = aujourdhui();
  const repas = await db.repas.findMany({
    where: { restaurantId: restaurant.id, serveurId: utilisateur.id, dateHeure: { gte: auj, lt: ajouterJours(auj, 1) } },
    orderBy: { dateHeure: "desc" },
    select: { id: true, dateHeure: true, mode: true, client: { select: { nom: true } }, abonnement: { select: { nomFormule: true } }, corrections: { select: { id: true }, take: 1 } },
  });
  const limite = new Date().getTime() - DELAI_ANNULATION_MS;
  const servis = repas.filter((r) => r.corrections.length === 0).length;

  return (
    <main className="flex min-h-dvh flex-col gap-4 px-4 pt-5 pb-5">
      <header className="flex items-center gap-3">
        <Link href="/scanner" aria-label={t("retour")} className="flex size-12 shrink-0 items-center justify-center rounded-field bg-surface">
          <ArrowLeft aria-hidden size={22} />
        </Link>
        <h1 className="text-titre">{t("titre")}</h1>
      </header>
      <p className="text-texte-doux">{t("total", { n: servis })}</p>
      <ul className="flex flex-col gap-2.5">
        {repas.map((r) => {
          const annule = r.corrections.length > 0;
          return (
            <Carte key={r.id} as="li" className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`font-semibold break-words ${annule ? "line-through" : ""}`}>{r.client.nom}</p>
                  <p className="text-petit text-texte-doux">{r.abonnement.nomFormule}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-semibold tabular-nums">{formaterHeure(r.dateHeure)}</span>
                  {annule ? <Badge ton="erreur">{t("annule")}</Badge> : r.mode === "MANUEL" && <Badge>{t("manuel")}</Badge>}
                </div>
              </div>
              {!annule && r.dateHeure.getTime() > limite && <AnnulerRepas repasId={r.id} />}
            </Carte>
          );
        })}
      </ul>
      <p className="text-petit text-texte-doux">{t("aide")}</p>
      <Installation permanente />
    </main>
  );
}

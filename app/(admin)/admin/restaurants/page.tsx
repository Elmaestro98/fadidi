import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { listerRestaurants } from "@/lib/admin/lecture";
import { ABONNES_MAX, OFFRES, PRIX_MENSUEL } from "@/lib/admin/offres";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { formaterFcfa } from "@/lib/format";
import { Ambiance } from "@/components/ui/ambiance";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { Pastille } from "@/components/ui/pastille";
import { FormulaireRestaurant } from "./formulaires";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("restaurants") };
}

/** Liste et création des restaurants (F-60). */
export default async function RestaurantsPage() {
  await exigerSuperAdmin();
  const t = await getTranslations("admin");
  const tPages = await getTranslations("pages");
  const restaurants = await listerRestaurants();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("restaurants")}</h1>
        <p className="text-texte-doux">{t("nombre", { n: restaurants.length })}</p>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Carte grande as="section" className="min-w-0 animate-apparaitre">
          {restaurants.length === 0 ? (
            <p className="text-texte-doux">{t("aucun")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-ligne">
              {restaurants.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/restaurants/${r.id}`} className="group flex flex-wrap items-center gap-3 rounded-field px-2 py-3.5 hover:bg-base-100">
                    <Pastille nom={r.nom} />
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block truncate font-semibold">{r.nom}</span>
                      <span className="block truncate text-petit text-texte-doux">{r.gerants.join(", ") || t("sansGerant")}</span>
                    </span>
                    <span className="text-petit text-texte-doux tabular-nums">{t("activiteCourte", { abonnes: r.abonnes, repas: r.repasMois })}</span>
                    <Badge>{t(`offres.${r.offre}`)}</Badge>
                    {r.statut === "SUSPENDU" && <Badge ton="erreur">{t("statuts.SUSPENDU")}</Badge>}
                    <ChevronRight aria-hidden size={18} className="shrink-0 transition-transform group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Carte>
        <Ambiance nom="marque" as="section" className="flex min-w-0 animate-apparaitre flex-col gap-5 rounded-bloc p-5 [animation-delay:80ms] bureau:p-6">
          <h2 className="text-titre">{t("nouveau")}</h2>
          <FormulaireRestaurant
            offres={OFFRES.map((o) => ({ valeur: o, nom: t(`offres.${o}`), detail: t("offreDetail", { prix: formaterFcfa(PRIX_MENSUEL[o]), max: ABONNES_MAX[o] ?? 0 }) }))}
          />
        </Ambiance>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, Building2, HandCoins, Search, Wallet, X } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { doitPayer, etatFacturation } from "@/lib/admin/facturation";
import { lireEncaisseDuMois, listerRestaurants } from "@/lib/admin/lecture";
import { ABONNES_MAX, OFFRES, PRIX_MENSUEL } from "@/lib/admin/offres";
import { estAsurveiller, FILTRES_RESTAURANTS, filtrerRestaurants, JOURS_SANS_REPAS, type FiltreRestaurants } from "@/lib/admin/suivi";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { formaterFcfa, formaterJour, formaterNombre } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { CarteChiffre } from "@/components/ui/carte-chiffre";
import { Pastille } from "@/components/ui/pastille";
import { BadgePaiement } from "./badge-paiement";
import { ActionsRestaurant, NouveauRestaurant } from "./gestion-restaurant";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("restaurants") };
}

// Une adresse mal formée donne la liste normale, jamais une erreur.
const parametres = z.object({ filter: z.enum(FILTRES_RESTAURANTS).catch("all"), q: z.string().trim().max(80).catch("") });

function adresse(filtre: FiltreRestaurants, recherche: string) {
  const p = new URLSearchParams();
  if (filtre !== "all") p.set("filter", filtre);
  if (recherche) p.set("q", recherche);
  const suite = p.toString();
  return suite ? `/admin/restaurants?${suite}` : "/admin/restaurants";
}

const COLONNES = "bureau:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1fr)]";

/** Gestion des restaurants : chiffres, recherche, création, modification et suspension (F-60, F-61). */
export default async function RestaurantsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigerSuperAdmin();
  const t = await getTranslations("admin");
  const tPages = await getTranslations("pages");
  const { filter: filtre, q: recherche } = parametres.parse(await searchParams);
  const [restaurants, encaisse] = await Promise.all([listerRestaurants(), lireEncaisseDuMois()]);
  const lignes = filtrerRestaurants(restaurants, filtre, recherche);
  const actifs = restaurants.filter((r) => r.statut === "ACTIF");
  const aSurveiller = actifs.filter((r) => estAsurveiller(r)).length;
  const enRetard = restaurants.filter((r) => doitPayer(r)).length;
  const auj = aujourdhui();
  const dernier = (d: Date | null) => (d === null ? t("jamais") : d >= auj ? t("aujourdhui") : formaterJour(d));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-titre">{tPages("restaurants")}</h1>
          <p className="text-texte-doux">{t("nombre", { n: restaurants.length })}</p>
        </div>
        <NouveauRestaurant
          offres={OFFRES.map((o) => ({ valeur: o, nom: t(`offres.${o}`), detail: t("offreDetail", { prix: formaterFcfa(PRIX_MENSUEL[o]), max: ABONNES_MAX[o] ?? 0 }) }))}
        />
      </header>

      <div className="grid animate-apparaitre gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CarteChiffre ton="marque" icone={<Building2 size={20} />} libelle={t("actifs")} valeur={actifs.length} detail={t("suspendus", { n: restaurants.length - actifs.length })} />
        <CarteChiffre
          ton={aSurveiller > 0 ? "ambre" : "surface"}
          icone={<BellRing size={20} />}
          libelle={t("aSurveiller")}
          valeur={aSurveiller}
          detail={t("aSurveillerAide", { n: JOURS_SANS_REPAS })}
          href={adresse("idle", "")}
        />
        <CarteChiffre ton={enRetard > 0 ? "ambre" : "surface"} icone={<HandCoins size={20} />} libelle={t("facturation.enRetard")} valeur={enRetard} detail={t("facturation.enRetardAide")} href={adresse("late", "")} />
        <CarteChiffre icone={<Wallet size={20} />} libelle={t("facturation.encaisse")} valeur={encaisse} unite={t("fcfa")} detail={t("facturation.attendu", { montant: formaterFcfa(actifs.reduce((n, r) => n + PRIX_MENSUEL[r.offre], 0)) })} />
      </div>

      <Carte grande as="section" className="flex min-w-0 animate-apparaitre flex-col gap-4 [animation-delay:80ms]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label={t("filtres.label")} className="flex flex-wrap gap-2">
            {FILTRES_RESTAURANTS.map((f) => (
              <Link
                key={f}
                href={adresse(f, recherche)}
                aria-current={f === filtre ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-field px-4 font-titre font-semibold ${f === filtre ? "bg-primary text-primary-content" : "bg-base-200"}`}
              >
                {t(`filtres.${f}`)}
              </Link>
            ))}
          </nav>
          <search className="w-full bureau:w-80">
            <form action="/admin/restaurants" className="flex items-center gap-2">
              {filtre !== "all" && <input type="hidden" name="filter" value={filtre} />}
              <input
                type="search"
                name="q"
                defaultValue={recherche}
                key={recherche}
                aria-label={t("recherche")}
                placeholder={t("recherche")}
                maxLength={80}
                autoComplete="off"
                className="input min-w-0 flex-1 border-texte-doux bg-surface text-corps"
              />
              <button type="submit" aria-label={t("rechercher")} className="btn btn-primary btn-square">
                <Search aria-hidden size={20} />
              </button>
              {recherche && (
                <Link href={adresse(filtre, "")} aria-label={t("effacer")} className="btn btn-ghost btn-square">
                  <X aria-hidden size={20} />
                </Link>
              )}
            </form>
          </search>
        </div>

        {lignes.length === 0 ? (
          <p className="py-6 text-texte-doux">{t(restaurants.length === 0 ? "aucun" : "aucunResultat")}</p>
        ) : (
          <div>
            <div aria-hidden className="hidden items-center pb-2 text-petit text-texte-doux bureau:flex">
              <div className={`grid flex-1 gap-4 px-3 ${COLONNES}`}>
                <span>{t("colonnes.restaurant")}</span>
                <span>{t("offre")}</span>
                <span>{t("colonnes.paiement")}</span>
                <span>{t("colonnes.abonnes")}</span>
                <span>{t("colonnes.repas")}</span>
                <span>{t("colonnes.dernier")}</span>
              </div>
              <span className="w-25 shrink-0" />
            </div>
            <ul className="flex flex-col divide-y divide-ligne">
              {lignes.map((r) => {
                const max = ABONNES_MAX[r.offre];
                const chiffres = [
                  { cle: "abonnes", valeur: max === null ? formaterNombre(r.abonnes) : `${r.abonnes} / ${max}`, fort: max !== null && r.abonnes >= max },
                  { cle: "repas", valeur: formaterNombre(r.repasMois), fort: false },
                  { cle: "dernier", valeur: dernier(r.dernierRepas), fort: estAsurveiller(r) },
                ] as const;
                return (
                  <li key={r.id} className="flex items-center gap-1 bureau:gap-0">
                    <Link href={`/admin/restaurants/${r.id}`} className={`grid min-w-0 flex-1 items-center gap-x-4 gap-y-2 rounded-field px-3 py-3 hover:bg-base-100 ${COLONNES}`}>
                      <span className="flex min-w-0 items-center gap-3">
                        <Pastille nom={r.nom} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{r.nom}</span>
                          <span className="block truncate text-petit text-texte-doux">{r.gerants.join(", ") || t("sansGerant")}</span>
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-1">
                        <Badge>{t(`offres.${r.offre}`)}</Badge>
                        {r.statut === "SUSPENDU" && <Badge ton="erreur">{t("statuts.SUSPENDU")}</Badge>}
                        {r.aRappeler && <Badge ton="ambre">{t("filtres.callback")}</Badge>}
                      </span>
                      <span className="flex">
                        <BadgePaiement etat={etatFacturation(r)} />
                      </span>
                      {chiffres.map((c) => (
                        <span key={c.cle} className="flex items-center gap-2 tabular-nums">
                          <span className="text-petit text-texte-doux bureau:sr-only">{t(`colonnes.${c.cle}`)}</span>
                          {c.fort ? <Badge ton="ambre">{c.valeur}</Badge> : c.valeur}
                        </span>
                      ))}
                    </Link>
                    <ActionsRestaurant icones restaurant={{ id: r.id, nom: r.nom, adresse: r.adresse, actif: r.statut === "ACTIF" }} />
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Carte>
    </div>
  );
}

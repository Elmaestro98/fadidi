import type { Metadata } from "next";
import Link from "next/link";
import { NotebookPen, Search, X } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { FILTRES, listerAbonnes, type Filtre } from "@/lib/abonnements/liste";
import { exigerEquipe } from "@/lib/auth/espaces";
import { formaterFcfa, formaterJour } from "@/lib/format";
import { formaterTelephone } from "@/lib/telephone";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Pastille } from "@/components/ui/pastille";
import { ActionsAbonne, AjouterAbonne } from "./gestion-abonne";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("abonnes") };
}

// Une adresse mal formée donne la liste normale, jamais une erreur.
const parametres = z.object({
  filter: z.enum(FILTRES).catch("all"),
  q: z.string().trim().max(80).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

function adresse(filtre: Filtre, recherche: string, page = 1) {
  const p = new URLSearchParams();
  if (filtre !== "all") p.set("filter", filtre);
  if (recherche) p.set("q", recherche);
  if (page > 1) p.set("page", String(page));
  const suite = p.toString();
  return suite ? `/subscribers?${suite}` : "/subscribers";
}

const COLONNES = "bureau:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,1fr)]";

/** Liste des abonnés : recherche et filtres (F-43, maquette gerant/03), ajout, modification et retrait. */
export default async function AbonnesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("abonnes");
  const tPages = await getTranslations("pages");
  const { filter: filtre, q: recherche, page: demandee } = parametres.parse(await searchParams);
  const { lignes, nbActifs, du, page, nbPages } = await listerAbonnes(restaurant.id, { filtre, recherche, page: demandee });
  const aide = filtre === "owing" ? t("aides.owing", { montant: formaterFcfa(du) }) : t(`aides.${filtre}`);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-titre">{tPages("abonnes")}</h1>
          <p className="text-texte-doux">{t("actifs", { n: nbActifs })}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 bureau:w-auto">
          <AjouterAbonne />
          <Bouton href="/subscribers/import" variante="discret">
            <NotebookPen aria-hidden size={20} />
            {t("reprendre")}
          </Bouton>
          <search className="w-full bureau:w-80">
            <form action="/subscribers" className="flex items-center gap-2">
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
      </header>

      <Carte grande as="section" className="flex min-w-0 flex-col gap-4">
        <nav aria-label={t("filtres.label")} className="flex flex-wrap gap-2">
          {FILTRES.map((f) => (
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
        {aide && <p className="text-petit text-texte-doux">{aide}</p>}

        {lignes.length === 0 ? (
          <p className="py-6 text-texte-doux">{t("aucun")}</p>
        ) : (
          <div>
            <div aria-hidden className="hidden items-center pb-2 text-petit text-texte-doux bureau:flex">
              <div className={`grid flex-1 gap-4 px-3 ${COLONNES}`}>
                <span>{t("colonnes.client")}</span>
                <span>{t("colonnes.formule")}</span>
                <span>{t("colonnes.restants")}</span>
                <span>{t("colonnes.fin")}</span>
              </div>
              <span className="w-25 shrink-0" />
            </div>
            <ul className="flex flex-col divide-y divide-ligne">
              {lignes.map(({ id, nom, telephone, telephone2, photo, du: reste, abonnement: a }) => (
                <li key={id} className="flex items-center gap-1 bureau:gap-0">
                  <Link href={`/subscribers/${id}`} className={`grid min-w-0 flex-1 items-center gap-x-4 gap-y-2 rounded-field px-3 py-3 hover:bg-base-100 ${COLONNES}`}>
                    <span className="flex min-w-0 items-center gap-3">
                      <Pastille nom={nom} photo={photo} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{nom}</span>
                        {telephone && <span className="block text-petit text-texte-doux">{formaterTelephone(telephone)}</span>}
                        {reste > 0 && <Badge ton="ambre">{t("doit", { montant: formaterFcfa(reste) })}</Badge>}
                      </span>
                    </span>
                    {a ? (
                      <>
                        <span className="truncate">{a.nomFormule}</span>
                        {a.repasRestants === null || a.nombreRepas === null ? (
                          <span>{t("illimite")}</span>
                        ) : (
                          <span className="flex items-center gap-3">
                            <span className="w-7 shrink-0 font-titre text-sous-titre font-semibold tabular-nums">
                              {a.repasRestants}
                              <span className="sr-only"> {t("colonnes.restants")}</span>
                            </span>
                            <span aria-hidden className="h-2.5 max-w-32 flex-1 overflow-hidden rounded-full bg-base-200">
                              <span
                                className={`block h-full rounded-full ${a.expireBientot ? "bg-accent" : "bg-primary"}`}
                                style={{ width: `${Math.min(100, Math.round((a.repasRestants / a.nombreRepas) * 100))}%` }}
                              />
                            </span>
                          </span>
                        )}
                        {a.statut === "ACTIF" ? (
                          <span className={a.expireBientot ? "font-semibold" : ""}>{formaterJour(a.dateFin)}</span>
                        ) : a.statut === "EN_PAUSE" ? (
                          <Badge ton="ambre">{t("enPause", { date: formaterJour(a.pauses[0].dateFin) })}</Badge>
                        ) : a.statut === "A_VENIR" ? (
                          <span className="font-semibold">{t("commence", { date: formaterJour(a.dateDebut) })}</span>
                        ) : (
                          <span className="font-semibold text-error">{t(`statuts.${a.statut}`)}</span>
                        )}
                      </>
                    ) : (
                      <span className="text-texte-doux">{t("sansAbonnement")}</span>
                    )}
                  </Link>
                  <ActionsAbonne
                    client={{ id, nom, telephone: telephone ? formaterTelephone(telephone) : "", telephone2: telephone2 ? formaterTelephone(telephone2) : "" }}
                    retire={filtre === "removed"}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}

        {nbPages > 1 && (
          <nav aria-label={t("pagination.label")} className="flex flex-wrap items-center justify-between gap-3">
            {page > 1 ? (
              <Bouton href={adresse(filtre, recherche, page - 1)} variante="discret">
                {t("pagination.precedente")}
              </Bouton>
            ) : (
              <span />
            )}
            <span className="text-petit text-texte-doux">{t("pagination.position", { page, total: nbPages })}</span>
            {page < nbPages ? (
              <Bouton href={adresse(filtre, recherche, page + 1)} variante="discret">
                {t("pagination.suivante")}
              </Bouton>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Carte>
    </div>
  );
}

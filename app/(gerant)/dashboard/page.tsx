import type { Metadata } from "next";
import Link from "next/link";
import { Ban, BellRing, CalendarClock, CalendarDays, ChartPie, ChevronRight, Clock, HandCoins, CirclePause, HandPlatter, MessageCircle, History, Hourglass, Search, ShieldCheck, Smartphone, TrendingDown, TrendingUp, TriangleAlert, Users, Wallet } from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { lireDettes } from "@/lib/abonnements/encaissement";
import { listerDemandesPause } from "@/lib/abonnements/demandes-pause";
import { lireDemandesLien } from "@/lib/auth/demandes-lien";
import { exigerEquipe } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { formaterDecimal, formaterFcfa, formaterHeure, formaterJour, formaterJourSemaine, formaterMois, formaterNombre } from "@/lib/format";
import { lireVersion } from "@/lib/stats/direct";
import { lireTableau } from "@/lib/stats/tableau";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { CarteChiffre } from "@/components/ui/carte-chiffre";
import { Anneau, Barres } from "@/components/ui/graphiques";
import { Pastille } from "@/components/ui/pastille";
import { TitreSection } from "@/components/ui/titre-section";
import { Activite } from "./activite";
import { RepondrePause } from "../repondre-pause";
import { ListeDemandes } from "../liste-demandes";
import { Actualiser } from "./actualiser";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("tableauDeBord") };
}

/** Chaque moyen garde toujours sa couleur ; son nom et son montant sont écrits à côté. */
const MOYENS = [
  ["ESPECES", "bg-base-content", "var(--color-base-content)"],
  ["WAVE", "bg-accent", "var(--color-accent)"],
  ["ORANGE_MONEY", "bg-vert-pale", "var(--color-vert-pale)"],
  ["AUTRE", "bg-base-300", "var(--color-base-300)"],
] as const;

const ICONE = { "aria-hidden": true, size: 20 } as const;
const LIGNE = "group -mx-2 flex items-center gap-3 rounded-field px-2 py-3 transition-colors hover:bg-base-100";

/** Tableau de bord du gérant (F-40, maquettes gerant/01 et 06). */
export default async function TableauDeBordPage() {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("tableau");
  const tAbonnes = await getTranslations("abonnes");
  const { tableau } = await getMessages();
  // Avant les chiffres : un repas validé pendant leur lecture provoquera une nouvelle mise à jour.
  const version = await lireVersion(restaurant.clerkOrgId);
  const d = await lireTableau(restaurant.id);
  const dettes = [...(await lireDettes(restaurant.id)).values()];
  const [demandes, pauses] = await Promise.all([lireDemandesLien(restaurant.id), listerDemandesPause(restaurant.id)]);
  const tPause = await getTranslations("pause");
  const auj = aujourdhui();

  const moyens = MOYENS.filter(([m]) => d.paiements.parMoyen.has(m)).map(([m, classe, fill]) => {
    const montant = d.paiements.parMoyen.get(m) ?? 0;
    return { cle: m, classe, fill, nom: tAbonnes(`fiche.moyens.${m}`), detail: formaterFcfa(montant), valeur: montant };
  });
  const heures = d.heures.map((h) => ({ libelle: t("heure", { h: h.heure }), principal: h.aujourdhui, repere: h.habitude }));
  const semaine = d.joursSemaine.map((j) => ({ libelle: t(`joursCourts.${j.rang}` as "joursCourts.1"), principal: j.repas }));
  const quinzaine = d.serie.slice(-14);
  const tendance = (n: number | null) =>
    n !== null && (
      <span className="flex items-center gap-1.5">
        {n < 0 ? <TrendingDown aria-hidden size={16} /> : <TrendingUp aria-hidden size={16} />}
        {t("tendance", { variation: `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}` })}
      </span>
    );
  const fleche = <ChevronRight aria-hidden size={18} className="shrink-0 text-texte-doux transition-transform group-hover:translate-x-1" />;

  return (
    <div className="flex flex-col gap-5">
      <Actualiser version={version} jour={auj.toISOString().slice(0, 10)} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-titre">{t("bonjour", { prenom: utilisateur.nom.split(/\s+/)[0] })}</h1>
          <p className="text-texte-doux first-letter:uppercase">{formaterJourSemaine(auj)}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 bureau:w-auto">
          <search className="min-w-60 flex-1">
            <form action="/subscribers" className="flex gap-2">
              <input type="search" name="q" aria-label={tAbonnes("recherche")} placeholder={tAbonnes("recherche")} maxLength={80} autoComplete="off" className="input min-w-0 flex-1 border-texte-doux bg-surface text-corps" />
              <button type="submit" aria-label={tAbonnes("rechercher")} className="btn btn-primary btn-square">
                <Search {...ICONE} />
              </button>
            </form>
          </search>
        </div>
      </header>

      {demandes.length > 0 && (
        <Carte grande as="section" className="flex flex-col gap-2">
          <TitreSection icone={<MessageCircle {...ICONE} />} titre={t("liens.titre", { n: demandes.length })} aide={t("liens.aide")} />
          <ListeDemandes demandes={demandes} />
        </Carte>
      )}

      {pauses.length > 0 && (
        <Carte grande as="section" className="flex flex-col gap-2">
          <TitreSection icone={<CirclePause {...ICONE} />} titre={tPause("demande.titre", { n: pauses.length })} aide={tPause("demande.aide")} />
          <ul className="flex flex-col divide-y divide-ligne">
            {pauses.map((p) => (
              <li key={p.client.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <Link href={`/subscribers/${p.client.id}`} className="font-semibold break-words underline-offset-4 hover:underline">
                    {p.client.nom}
                  </Link>
                  <span className="block text-petit text-texte-doux">{tPause("ligne", { debut: formaterJour(p.dateDebut), fin: formaterJour(p.dateFin), motif: tPause(`motifs.${p.motif}`) })}</span>
                </span>
                <RepondrePause clientId={p.client.id} nom={p.client.nom} />
              </li>
            ))}
          </ul>
        </Carte>
      )}

      <div className="grid animate-apparaitre gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <CarteChiffre
          ton="marque"
          icone={<HandPlatter {...ICONE} />}
          libelle={t("servisAujourdhui")}
          valeur={d.servisAujourdhui}
          detail={d.moyenne === null ? undefined : t(d.servisAujourdhui > d.moyenne ? "plusQueMoyenne" : "moyenneHabituelle", { n: d.moyenne })}
          courbe={quinzaine.map((j) => j.repas)}
        />
        <CarteChiffre
          icone={<Wallet {...ICONE} />}
          libelle={t("encaisse", { mois: formaterMois(auj) })}
          valeur={d.paiements.total}
          unite={t("devise")}
          detail={tendance(d.tendanceEncaisse) || undefined}
          courbe={quinzaine.map((j) => j.encaisse)}
        />
        <CarteChiffre href="/subscribers?filter=active" icone={<Users {...ICONE} />} libelle={t("actifs")} valeur={d.abonnes.actifs} detail={t("ventes", { n: d.ventesSemaine })} />
        <CarteChiffre
          href="/subscribers?filter=expiring"
          ton={d.abonnes.expirant > 0 ? "ambre" : "surface"}
          icone={<Hourglass {...ICONE} />}
          libelle={t("expirent")}
          valeur={d.abonnes.expirant}
          detail={t(d.abonnes.expirant > 0 ? "aRelancer" : "personneARelancer")}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Carte grande as="section" className="min-w-0 animate-apparaitre [animation-delay:80ms] xl:col-span-2">
          <NextIntlClientProvider messages={{ tableau }}>
            <Activite serie={d.serie.map((j) => ({ jour: j.jour.toISOString(), repas: j.repas, encaisse: j.encaisse }))} />
          </NextIntlClientProvider>
        </Carte>

        <Carte grande as="section" className="flex min-w-0 animate-apparaitre flex-col gap-5 [animation-delay:160ms]">
          <TitreSection icone={<ChartPie {...ICONE} />} titre={t("moyensPaiement")} aide={formaterMois(auj)} />
          {moyens.length === 0 ? (
            <p className="text-texte-doux">{t("aucunPaiement")}</p>
          ) : (
            <>
              <div className="relative mx-auto size-56">
                <p className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-titre text-sous-titre font-semibold tabular-nums">{formaterNombre(d.paiements.total)}</span>
                  <span className="text-petit text-texte-doux">{t("devise")}</span>
                </p>
                <div aria-hidden className="relative size-full">
                  <Anneau parts={moyens.map(({ cle, nom, detail, valeur, fill }) => ({ cle, nom, detail, valeur, fill }))} />
                </div>
              </div>
              <ul className="flex flex-col gap-2">
                {moyens.map((m) => (
                  <li key={m.cle} className="flex items-center gap-2.5">
                    <span aria-hidden className={`size-3 rounded-full ${m.classe}`} />
                    <span className="flex-1">{m.nom}</span>
                    <span className="font-semibold tabular-nums">{m.detail}</span>
                  </li>
                ))}
              </ul>
              {d.paiements.rembourse > 0 && <p className="text-petit text-texte-doux">{t("rembourse", { montant: formaterFcfa(d.paiements.rembourse) })}</p>}
            </>
          )}
        </Carte>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Carte grande as="section" className="flex min-w-0 animate-apparaitre flex-col gap-5 [animation-delay:240ms]">
          <TitreSection icone={<Clock {...ICONE} />} titre={t("affluence")} aide={t("affluenceAide")} />
          {heures.length === 0 ? (
            <p className="text-texte-doux">{t("aucunRepas")}</p>
          ) : (
            <>
              <ul aria-hidden className="flex flex-wrap gap-x-5 text-petit">
                <li className="flex items-center gap-2">
                  <span className="size-3 rounded-full bg-accent" />
                  {t("aujourdhui")}
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3 rounded-full bg-base-content" />
                  {t("habitude")}
                </li>
              </ul>
              <div aria-hidden className="h-60">
                <Barres points={heures} noms={{ principal: t("aujourdhui"), repere: t("habitude") }} />
              </div>
              <ul className="sr-only">
                {heures.map((h) => (
                  <li key={h.libelle}>{t("heureLue", { heure: h.libelle, n: h.principal, habitude: formaterDecimal(h.repere) })}</li>
                ))}
              </ul>
            </>
          )}
        </Carte>

        <Carte grande as="section" className="flex min-w-0 animate-apparaitre flex-col gap-5 [animation-delay:240ms]">
          <TitreSection icone={<CalendarDays {...ICONE} />} titre={t("semaine")} aide={t("semaineAide")} action={tendance(d.tendanceRepas) && <Badge>{tendance(d.tendanceRepas)}</Badge>} />
          <div aria-hidden className="mt-auto h-60">
            <Barres points={semaine} noms={{ principal: t("enMoyenne") }} />
          </div>
          <ul className="sr-only">
            {semaine.map((j) => (
              <li key={j.libelle}>{t("jourLu", { jour: j.libelle, n: j.principal })}</li>
            ))}
          </ul>
        </Carte>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <Carte grande as="section" className="flex min-w-0 animate-apparaitre flex-col gap-2 [animation-delay:160ms]">
          <TitreSection icone={<BellRing {...ICONE} />} titre={t("relancer")} />
          {dettes.length > 0 && (
            <Link href="/subscribers?filter=owing" className="group flex items-center gap-3 rounded-box bg-base-200 p-3">
              <HandCoins {...ICONE} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold tabular-nums">{formaterFcfa(dettes.reduce((n, d) => n + d, 0))}</span>
                <span className="block text-petit">{t("resteARecevoir", { n: dettes.length })}</span>
              </span>
              {fleche}
            </Link>
          )}
          {d.expirant.length === 0 ? (
            <p className="mt-2 text-texte-doux">{t("personneARelancer")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-ligne">
              {d.expirant.map((a) => (
                <li key={a.id}>
                  <Link href={`/subscribers/${a.client.id}`} className={LIGNE}>
                    <Pastille nom={a.client.nom} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{a.client.nom}</span>
                      <span className="flex items-center gap-1.5 text-petit text-texte-doux">
                        <CalendarClock aria-hidden size={14} className="shrink-0" />
                        {a.repasRestants === null ? t("expireLe", { date: formaterJour(a.dateFin) }) : t("resteExpireLe", { n: a.repasRestants, date: formaterJour(a.dateFin) })}
                      </span>
                    </span>
                    {fleche}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Carte>

        <Carte grande as="section" className="flex min-w-0 animate-apparaitre flex-col gap-2 [animation-delay:240ms]">
          <TitreSection icone={<History {...ICONE} />} titre={t("derniers")} />
          {d.derniers.length === 0 ? (
            <p className="mt-2 text-texte-doux">{t("aucunAujourdhui")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-ligne">
              {d.derniers.map((r) => (
                // Un nouveau repas apparaît en fondu en haut de la liste.
                <li key={r.id} className="animate-apparaitre">
                  <Link href={`/subscribers/${r.clientId}`} className={LIGNE}>
                    <Pastille nom={r.client.nom} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{r.client.nom}</span>
                      <span className="block text-petit text-texte-doux">{t("serviPar", { heure: formaterHeure(r.dateHeure), nom: r.serveur.nom })}</span>
                    </span>
                    {r.corrections.length > 0 ? (
                      <Badge ton="erreur" icone={<Ban aria-hidden size={14} />}>
                        {t("annule")}
                      </Badge>
                    ) : (
                      r.mode === "MANUEL" && <Badge icone={<Smartphone aria-hidden size={14} />}>{t("manuel")}</Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Carte>

        <Carte grande as="section" className="flex min-w-0 animate-apparaitre flex-col gap-2 [animation-delay:320ms]">
          <TitreSection icone={<ShieldCheck {...ICONE} />} titre={t("surveiller")} aide={t("surveillerAide")} />
          {d.surveillance.length === 0 ? (
            <p className="mt-2 text-texte-doux">{t("rienASurveiller")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-ligne">
              {d.surveillance.map((p) => (
                <li key={p.id} className="flex items-start gap-3 py-3">
                  <Pastille nom={p.nom} />
                  <div className="flex min-w-0 flex-col items-start gap-1 text-petit">
                    <span className="text-corps font-semibold break-words">{p.nom}</span>
                    {p.rythmes > 0 && (
                      <Badge ton="erreur" icone={<TriangleAlert aria-hidden size={14} />}>
                        {t("rythmes", { n: p.rythmes })}
                      </Badge>
                    )}
                    {p.manuels > 0 && <span>{t("manuels", { n: p.manuels })}</span>}
                    {p.annulations > 0 && <span>{t("annulations", { n: p.annulations })}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      </div>
    </div>
  );
}

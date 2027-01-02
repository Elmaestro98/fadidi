import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, HandCoins, HandPlatter, ScrollText, TrendingUp, UserCog, UserRound, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { couvertJusquau, debutPropose, etatFacturation, finPeriode, MOIS_ESSAI } from "@/lib/admin/facturation";
import { lireRestaurant } from "@/lib/admin/lecture";
import { ABONNES_MAX, OFFRES, PRIX_MENSUEL } from "@/lib/admin/offres";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterDate, formaterFcfa, formaterJourCourt, formaterJourSemaine } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { CarteChiffre } from "@/components/ui/carte-chiffre";
import { CourbeJours } from "@/components/ui/graphiques";
import { Selection } from "@/components/ui/selection";
import { TitreSection } from "@/components/ui/titre-section";
import { choisirOffre, retirerUnGerant } from "../actions";
import { BadgePaiement } from "../badge-paiement";
import { FormulaireGerant } from "../formulaires";
import { AnnulerPaiement, ChangerEssai, EnregistrerPaiement } from "../gestion-paiements";
import { ActionsRestaurant } from "../gestion-restaurant";
import { ContactEtNotes, Demarrage } from "./suivi";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("restaurants") };
}

/** Fiche d'un restaurant : offre, gérants, suspension (F-60, F-61). */
export default async function RestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  await exigerSuperAdmin();
  const { id } = await params;
  const restaurant = await lireRestaurant(id);
  if (!restaurant) notFound();
  const t = await getTranslations("admin");
  const { nom, adresse, offre, statut, abonnes, repasMois, membres, serie, equipe, paiementsSaas, essaiJusquau } = restaurant;
  const max = ABONNES_MAX[offre];
  const actif = statut === "ACTIF";
  const payes = paiementsSaas.filter((p) => p.annuleLe === null).sort((a, b) => b.fin.getTime() - a.fin.getTime());
  const periodes = { essaiJusquau, payeJusquau: payes.at(0)?.fin ?? null };
  const couvert = couvertJusquau(periodes);
  const auj = aujourdhui();

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Link href="/admin/restaurants" className="btn btn-ghost self-start">
          <ArrowLeft aria-hidden size={18} />
          {t("retour")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-titre break-words">{nom}</h1>
          <Badge ton={actif ? "succes" : "erreur"}>{t(`statuts.${statut}`)}</Badge>
        </div>
        <p className="text-texte-doux">{[adresse, t("depuis", { date: formaterDate(restaurant.createdAt) })].filter(Boolean).join(" · ")}</p>
        <ActionsRestaurant restaurant={{ id, nom, adresse, actif }} />
      </header>

      <Demarrage etapes={restaurant.demarrage} />

      <div className="grid animate-apparaitre gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <CarteChiffre ton={max !== null && abonnes >= max ? "ambre" : "surface"} icone={<Users size={20} />} libelle={t("abonnes")} valeur={abonnes} detail={max === null ? t("sansLimite") : t("limite", { max })} />
        <CarteChiffre icone={<HandPlatter size={20} />} libelle={t("repasMois")} valeur={repasMois} detail={t("sansAnnules")} />
        <CarteChiffre icone={<UserRound size={20} />} libelle={t("equipe")} valeur={equipe} detail={t("equipeAide")} />
      </div>

      <Carte grande as="section" className="flex animate-apparaitre flex-col gap-5">
        <TitreSection icone={<TrendingUp size={20} />} titre={t("activite")} aide={t("activiteAide", { n: serie.reduce((n, j) => n + j.repas, 0) })} />
        <div aria-hidden className="h-60">
          <CourbeJours
            moyenne={null}
            points={serie.map((j) => ({ cle: j.jour.toISOString(), court: formaterJourCourt(j.jour), titre: formaterJourSemaine(j.jour), detail: t("repas", { n: j.repas }), valeur: j.repas }))}
          />
        </div>
      </Carte>

      <ContactEtNotes restaurant={restaurant} />

      <Carte grande as="section" className="flex animate-apparaitre flex-col gap-5">
        <TitreSection
          icone={<HandCoins size={20} />}
          titre={t("facturation.titre")}
          aide={couvert ? t("facturation.couvert", { date: formaterDate(couvert) }) : t("facturation.jamaisCouvert")}
          action={<BadgePaiement etat={etatFacturation(periodes)} />}
        />
        <div className="flex flex-wrap gap-2">
          <EnregistrerPaiement restaurantId={id} prix={PRIX_MENSUEL[offre]} debut={ecrireJour(debutPropose(periodes))} aujourdhui={ecrireJour(auj)} />
          <ChangerEssai restaurantId={id} fin={ecrireJour(essaiJusquau && essaiJusquau >= auj ? essaiJusquau : finPeriode(auj, MOIS_ESSAI))} />
        </div>
        {paiementsSaas.length === 0 ? (
          <p className="text-texte-doux">{t("facturation.aucun")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-ligne">
            {paiementsSaas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <div className="min-w-0">
                  <p className={`font-semibold ${p.annuleLe ? "line-through" : ""}`}>{t("facturation.periode", { debut: formaterDate(p.debut), fin: formaterDate(p.fin) })}</p>
                  <p className="text-petit break-words text-texte-doux">
                    {[t(`offres.${p.offre}`), t(`facturation.moyens.${p.moyen}`), p.reference, t("facturation.recu", { date: formaterDate(p.recuLe) })].filter(Boolean).join(" · ")}
                  </p>
                  {p.annuleLe && <p className="text-petit break-words">{t("facturation.annuleMotif", { motif: p.motifAnnulation ?? "" })}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-semibold tabular-nums ${p.annuleLe ? "line-through" : ""}`}>{formaterFcfa(p.montantFcfa)}</span>
                  {!p.annuleLe && <AnnulerPaiement restaurantId={id} paiementId={p.id} montant={formaterFcfa(p.montantFcfa)} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Carte>

      <div className="grid animate-apparaitre items-start gap-5 [animation-delay:80ms] bureau:grid-cols-2">
        <Carte grande as="section" className="flex min-w-0 flex-col gap-5">
          <TitreSection icone={<UserCog size={20} />} titre={t("gerants")} aide={t("gerantsAide")} />
          <ul className="flex flex-col divide-y divide-ligne">
            {membres.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 py-3">
                <p className="font-semibold break-words">{m.utilisateur.nom}</p>
                {m.utilisateur.email && <p className="text-petit break-all text-texte-doux">{m.utilisateur.email}</p>}
                {membres.length > 1 && (
                  <details>
                    <summary className="btn btn-ghost list-none">{t("retirer")}</summary>
                    <form action={retirerUnGerant.bind(null, id, m.id)} className="mt-2 flex flex-col items-start gap-3">
                      <p>{t("retirerAide", { nom: m.utilisateur.nom })}</p>
                      <Bouton type="submit" variante="danger">{t("retirerConfirmer")}</Bouton>
                    </form>
                  </details>
                )}
              </li>
            ))}
          </ul>
          <FormulaireGerant restaurantId={id} />
        </Carte>

        <div className="flex min-w-0 flex-col gap-5">
          <Carte grande as="section" className="flex flex-col gap-4">
            <TitreSection icone={<BadgeCheck size={20} />} titre={t("offre")} aide={t("offreAide")} />
            <form action={choisirOffre.bind(null, id)} className="flex flex-col gap-4">
              <Selection
                key={offre}
                nom="offre"
                label={t("offreChoisie")}
                defaultValue={offre}
                options={OFFRES.map((o) => ({ valeur: o, texte: `${t(`offres.${o}`)} · ${t("offreDetail", { prix: formaterFcfa(PRIX_MENSUEL[o]), max: ABONNES_MAX[o] ?? 0 })}` }))}
              />
              <Bouton type="submit" className="self-start">{t("changerOffre")}</Bouton>
            </form>
          </Carte>

          <Bouton href={`/admin/audit?restaurant=${id}`} variante="discret" className="self-start">
            <ScrollText aria-hidden size={18} />
            {t("voirJournal")}
          </Bouton>
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CirclePause, CirclePlay, HandPlatter, ScrollText, UserCog, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lireRestaurant } from "@/lib/admin/lecture";
import { ABONNES_MAX, OFFRES, PRIX_MENSUEL } from "@/lib/admin/offres";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { formaterDate, formaterFcfa } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { CarteChiffre } from "@/components/ui/carte-chiffre";
import { Champ } from "@/components/ui/champ";
import { Selection } from "@/components/ui/selection";
import { TitreSection } from "@/components/ui/titre-section";
import { choisirOffre, reactiver, retirerUnGerant, suspendre } from "../actions";
import { FormulaireGerant } from "../formulaires";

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
  const { nom, offre, statut, abonnes, repasMois, membres } = restaurant;
  const max = ABONNES_MAX[offre];
  const actif = statut === "ACTIF";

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
        <p className="text-texte-doux">{t("depuis", { date: formaterDate(restaurant.createdAt) })}</p>
      </header>

      <div className="grid animate-apparaitre gap-4 sm:grid-cols-2">
        <CarteChiffre ton={max !== null && abonnes >= max ? "ambre" : "surface"} icone={<Users size={20} />} libelle={t("abonnes")} valeur={abonnes} detail={max === null ? t("sansLimite") : t("limite", { max })} />
        <CarteChiffre icone={<HandPlatter size={20} />} libelle={t("repasMois")} valeur={repasMois} detail={t("sansAnnules")} />
      </div>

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

          <Carte grande as="section" className="flex flex-col gap-4">
            <TitreSection icone={actif ? <CirclePause size={20} /> : <CirclePlay size={20} />} titre={t(actif ? "suspendre" : "reactiver")} />
            <p>{t(actif ? "suspendreAide" : "reactiverAide")}</p>
            {actif ? (
              <details>
                <summary className="btn btn-ghost list-none">{t("suspendreOuvrir")}</summary>
                <form action={suspendre.bind(null, id)} className="mt-3 flex flex-col gap-4">
                  <Champ nom="motif" label={t("motif")} aide={t("motifAide")} required minLength={3} maxLength={200} autoComplete="off" />
                  <Bouton type="submit" variante="danger" className="self-start">{t("suspendreConfirmer")}</Bouton>
                </form>
              </details>
            ) : (
              <form action={reactiver.bind(null, id)}>
                <Bouton type="submit">{t("reactiver")}</Bouton>
              </form>
            )}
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

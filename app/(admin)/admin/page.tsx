import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarDays, HandPlatter, ScrollText, TrendingUp, Trophy, Wallet } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lireJournal, lireVueGlobale } from "@/lib/admin/lecture";
import { exigerSuperAdmin } from "@/lib/auth/espaces";
import { formaterFcfa, formaterJourCourt, formaterJourSemaine, formaterNombre } from "@/lib/format";
import { Carte } from "@/components/ui/carte";
import { CarteChiffre } from "@/components/ui/carte-chiffre";
import { CourbeJours } from "@/components/ui/graphiques";
import { TitreSection } from "@/components/ui/titre-section";
import { ListeJournal } from "./liste-journal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("vueGlobale") };
}

/** Vue globale de l'éditeur : restaurants, repas, revenus estimés (F-62). */
export default async function VueGlobalePage() {
  await exigerSuperAdmin();
  const t = await getTranslations("admin");
  const tPages = await getTranslations("pages");
  const [{ serie, actifs, suspendus, repasMois, revenuMensuel, encaisse, classement }, { entrees }] = await Promise.all([lireVueGlobale(), lireJournal(null, 1, 6)]);
  const repasDuJour = serie[serie.length - 1].repas;
  const total = serie.reduce((n, j) => n + j.repas, 0);
  const premier = Math.max(1, classement[0]?.repasMois ?? 0);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("vueGlobale")}</h1>
        <p className="text-texte-doux">{t("vueAide")}</p>
      </header>

      <div className="grid animate-apparaitre gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CarteChiffre ton="marque" icone={<Building2 size={20} />} libelle={t("actifs")} valeur={actifs} detail={t("suspendus", { n: suspendus })} href="/admin/restaurants" />
        <CarteChiffre icone={<HandPlatter size={20} />} libelle={t("repasJour")} valeur={repasDuJour} courbe={serie.slice(-7).map((j) => j.repas)} />
        <CarteChiffre icone={<CalendarDays size={20} />} libelle={t("repasMois")} valeur={repasMois} detail={t("sansAnnules")} />
        <CarteChiffre icone={<Wallet size={20} />} libelle={t("facturation.encaisse")} valeur={encaisse} unite={t("fcfa")} detail={t("facturation.attendu", { montant: formaterFcfa(revenuMensuel) })} />
      </div>

      <Carte grande as="section" className="flex animate-apparaitre flex-col gap-5 [animation-delay:80ms]">
        <TitreSection icone={<TrendingUp size={20} />} titre={t("activite")} aide={t("activiteAide", { n: total })} />
        <div aria-hidden className="h-72">
          <CourbeJours
            moyenne={null}
            points={serie.map((j) => ({ cle: j.jour.toISOString(), court: formaterJourCourt(j.jour), titre: formaterJourSemaine(j.jour), detail: t("repas", { n: j.repas }), valeur: j.repas }))}
          />
        </div>
        <details>
          <summary className="btn btn-ghost list-none">{t("voirTableau")}</summary>
          <ul className="mt-2 flex flex-col divide-y divide-ligne">
            {serie.toReversed().map((j) => (
              <li key={j.jour.toISOString()} className="flex justify-between gap-4 py-1.5">
                <span className="first-letter:uppercase">{formaterJourSemaine(j.jour)}</span>
                <span className="font-semibold tabular-nums">{formaterNombre(j.repas)}</span>
              </li>
            ))}
          </ul>
        </details>
      </Carte>

      <div className="grid animate-apparaitre items-start gap-5 [animation-delay:160ms] bureau:grid-cols-2">
        <Carte grande as="section" className="flex min-w-0 flex-col gap-4">
          <TitreSection icone={<Trophy size={20} />} titre={t("classement")} aide={t("classementAide")} />
          {classement.length === 0 && <p className="text-texte-doux">{t("aucun")}</p>}
          <ol className="flex flex-col gap-2">
            {classement.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/restaurants/${r.id}`} className="flex flex-col gap-2 rounded-field p-2 hover:bg-base-100">
                  <span className="flex justify-between gap-4">
                    <span className="min-w-0 truncate font-semibold">{r.nom}</span>
                    <span className="shrink-0 tabular-nums">{t("repas", { n: r.repasMois })}</span>
                  </span>
                  <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-base-200">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round((r.repasMois / premier) * 100)}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Carte>
        <Carte grande as="section" className="flex min-w-0 flex-col gap-4">
          <TitreSection icone={<ScrollText size={20} />} titre={t("dernieres")} action={<Link href="/admin/audit" className="btn btn-ghost">{t("toutVoir")}</Link>} />
          <ListeJournal entrees={entrees} />
        </Carte>
      </div>
    </div>
  );
}

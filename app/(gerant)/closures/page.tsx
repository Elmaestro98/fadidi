import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { StatutFermeture } from "@prisma/client";
import { db } from "@/lib/db";
import { ajouterJours, aujourdhui, memeJour } from "@/lib/dates";
import { exigerEquipe } from "@/lib/auth/espaces";
import { fetesAVenir } from "@/lib/fermetures/fetes";
import { estModifiable } from "@/lib/fermetures/service";
import { ecrireJour, JOURS_APRES_COUP, lireJour, porteeDe } from "@/lib/fermetures/validation";
import { formaterJour, formaterJourSemaine, formaterMois } from "@/lib/format";
import { Ambiance } from "@/components/ui/ambiance";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { resterOuvert, rouvrirRestaurant } from "./actions";
import { FormulaireFermeture } from "./formulaire-fermeture";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("fermetures") };
}

const NB_FETES = 4;
const texte = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Calendrier des fermetures (F-51, maquette gerant/05). */
export default async function FermeturesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("fermetures");
  const tPages = await getTranslations("pages");
  const params = await searchParams;
  const auj = aujourdhui();

  // Une adresse mal formée ramène à aujourd'hui, jamais à une erreur.
  const choisi = lireJour(texte(params.day)) ?? auj;
  const mois = lireJour(`${texte(params.month)}-01`) ?? new Date(Date.UTC(choisi.getUTCFullYear(), choisi.getUTCMonth(), 1));
  const finMois = new Date(Date.UTC(mois.getUTCFullYear(), mois.getUTCMonth() + 1, 0));
  const fetes = fetesAVenir(auj);
  const fete = fetes.find((f) => f.id === texte(params.holiday));

  const [fermetures, reponses] = await Promise.all([
    db.fermeture.findMany({
      where: {
        restaurantId: restaurant.id,
        statut: StatutFermeture.CONFIRMEE,
        // Le mois affiché, le jour choisi et tout ce qui est à venir.
        OR: [{ dateFin: { gte: auj } }, { dateDebut: { lte: finMois }, dateFin: { gte: mois } }, { dateDebut: { lte: choisi }, dateFin: { gte: choisi } }],
      },
      orderBy: { dateDebut: "asc" },
    }),
    db.fermeture.findMany({ where: { restaurantId: restaurant.id, origine: "FETE_PROPOSEE", statut: { not: StatutFermeture.PROPOSEE } }, select: { precision: true, dateDebut: true } }),
  ]);

  const duJour = (d: Date) => fermetures.filter((f) => f.dateDebut <= d && d <= f.dateFin);
  const nomDe = (f: (typeof fermetures)[number]) => f.precision ?? t(`motifs.${f.motif}`);
  const periode = (f: { dateDebut: Date; dateFin: Date }) =>
    memeJour(f.dateDebut, f.dateFin) ? formaterJour(f.dateDebut) : t("periode", { debut: formaterJour(f.dateDebut), fin: formaterJour(f.dateFin) });
  const adresse = (p: { mois?: Date; jour?: Date }) => {
    const q = new URLSearchParams({ month: ecrireJour(p.mois ?? mois).slice(0, 7), day: ecrireJour(p.jour ?? choisi) });
    if (fete) q.set("holiday", fete.id);
    return `/closures?${q}`;
  };
  const moisVoisin = (n: number) => new Date(Date.UTC(mois.getUTCFullYear(), mois.getUTCMonth() + n, 1));

  const jours = Array.from({ length: finMois.getUTCDate() }, (_, i) => ajouterJours(mois, i));
  const vides = (mois.getUTCDay() + 6) % 7;
  const limite = ajouterJours(auj, -JOURS_APRES_COUP);

  const fermeesCeJour = duJour(choisi);
  const creneauxFermes = new Set(fermeesCeJour.flatMap((f) => f.creneaux));
  const peutFermer = choisi >= limite && creneauxFermes.size < 2;
  // Net des prolongations de chaque fermeture : une ligne négative reprend une ligne positive.
  const nets = fermeesCeJour.length
    ? await db.prolongation.groupBy({
        by: ["fermetureId", "abonnementId"],
        where: { restaurantId: restaurant.id, fermetureId: { in: fermeesCeJour.map((f) => f.id) } },
        _sum: { joursAjoutes: true },
      })
    : [];

  const prevues = fermetures.filter((f) => f.dateFin >= auj);
  // Une fête reste « répondue » même si le gérant a ajusté sa date de quelques jours.
  const aConfirmer = fetes
    .filter((f) => !reponses.some((r) => r.precision === f.nom && Math.abs(r.dateDebut.getTime() - f.date.getTime()) < 45 * 86_400_000))
    .slice(0, NB_FETES);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("fermetures")}</h1>
        <p className="text-texte-doux">{t("sousTitre")}</p>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Carte grande as="section" className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-titre first-letter:uppercase">{formaterMois(mois)}</h2>
            <div className="flex gap-2">
              <Link href={adresse({ mois: moisVoisin(-1) })} aria-label={t("moisPrecedent")} className="flex size-12 items-center justify-center rounded-field bg-base-100">
                <ChevronLeft aria-hidden size={20} />
              </Link>
              <Link href={adresse({ mois: moisVoisin(1) })} aria-label={t("moisSuivant")} className="flex size-12 items-center justify-center rounded-field bg-base-100">
                <ChevronRight aria-hidden size={20} />
              </Link>
            </div>
          </div>
          <div aria-hidden className="grid grid-cols-7 gap-1 pb-2 text-center text-petit text-texte-doux bureau:gap-1.5">
            {(["lun", "mar", "mer", "jeu", "ven", "sam", "dim"] as const).map((j) => (
              <span key={j}>{t(`jours.${j}`)}</span>
            ))}
          </div>
          <ol className="grid grid-cols-7 gap-1 bureau:gap-1.5">
            {jours.map((d, i) => {
              const fermees = duJour(d);
              const creneaux = [...new Set(fermees.flatMap((f) => f.creneaux))];
              const estChoisi = memeJour(d, choisi);
              const estAuj = memeJour(d, auj);
              const etat = creneaux.length > 0 ? t(`cases.${porteeDe(creneaux)}`) : estAuj ? t("cases.aujourdhui") : null;
              const forme = `flex min-h-14 flex-col items-center justify-center rounded-field border-2 bureau:min-h-20 bureau:rounded-box ${
                estChoisi
                  ? "border-primary bg-primary font-semibold text-primary-content"
                  : `${estAuj ? "border-primary font-semibold" : "border-transparent"} ${creneaux.length > 0 ? "bg-accent font-semibold text-accent-content" : d < limite ? "text-texte-doux" : "bg-base-100"}`
              }`;
              const contenu = (
                <>
                  <span aria-hidden className="font-titre text-sous-titre tabular-nums">
                    {d.getUTCDate()}
                  </span>
                  <span className="sr-only">{[formaterJourSemaine(d), ...fermees.map(nomDe)].join(", ")}</span>
                  {etat && <span className="text-mini">{etat}</span>}
                </>
              );
              return (
                <li key={i} style={i === 0 ? { gridColumnStart: vides + 1 } : undefined}>
                  {d < limite && fermees.length === 0 ? (
                    <span className={forme}>{contenu}</span>
                  ) : (
                    <Link href={adresse({ jour: d })} scroll={false} aria-current={estChoisi ? "date" : undefined} className={forme}>
                      {contenu}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </Carte>

        <div className="flex min-w-0 flex-col gap-5">
          <Ambiance nom="marque" as="section" className="flex flex-col gap-5 rounded-bloc p-5 bureau:p-6">
            <h2 className="text-titre first-letter:uppercase">{formaterJourSemaine(choisi)}</h2>
            {fermeesCeJour.map((f) => {
              const prolonges = nets.filter((n) => n.fermetureId === f.id && (n._sum.joursAjoutes ?? 0) > 0).length;
              const enCours = f.dateDebut < auj && f.dateFin >= auj;
              return (
                <div key={f.id} className="flex flex-col gap-3">
                  <div>
                    <p className="font-titre text-sous-titre font-semibold">{t("fermeePour", { nom: nomDe(f) })}</p>
                    <p>
                      {periode(f)}, {t(`portees.${porteeDe(f.creneaux)}`).toLowerCase()}
                    </p>
                    <p className="text-petit">{t("prolonges", { n: prolonges })}</p>
                  </div>
                  {estModifiable(f) && (
                    <>
                      <details>
                        <summary className="btn btn-secondary w-full list-none">{t("rouvrir")}</summary>
                        <form action={rouvrirRestaurant.bind(null, f.id)} className="mt-3 flex flex-col gap-3">
                          <p>{t(enCours ? "rouvrirEnCours" : "rouvrirAide")}</p>
                          <Bouton type="submit">{t(enCours ? "rouvrirAujourdhui" : "rouvrirConfirmer")}</Bouton>
                        </form>
                      </details>
                      <details>
                        <summary className="btn btn-ghost w-full list-none">{t("modifier")}</summary>
                        <div className="mt-3">
                          <FormulaireFermeture
                            key={f.updatedAt.toISOString()}
                            id={f.id}
                            feteId={null}
                            nomFete={f.origine === "FETE_PROPOSEE" ? (f.precision ?? undefined) : undefined}
                            valeurs={{ dateDebut: ecrireJour(f.dateDebut), dateFin: ecrireJour(f.dateFin), portee: porteeDe(f.creneaux), motif: f.motif, precision: f.precision ?? "" }}
                          />
                        </div>
                      </details>
                    </>
                  )}
                </div>
              );
            })}
            {peutFermer ? (
              <FormulaireFermeture
                key={`${ecrireJour(choisi)}-${fete?.id ?? ""}-${creneauxFermes.size}`}
                id={null}
                feteId={fete?.id ?? null}
                nomFete={fete?.nom}
                valeurs={{
                  dateDebut: ecrireJour(choisi),
                  dateFin: ecrireJour(choisi),
                  portee: creneauxFermes.has("MIDI") ? "SOIR" : creneauxFermes.has("SOIR") ? "MIDI" : "JOURNEE",
                  motif: fete?.motif ?? "TRAVAUX",
                  precision: "",
                }}
              />
            ) : (
              fermeesCeJour.length === 0 && <p>{t("tropAncien")}</p>
            )}
          </Ambiance>

          <Carte grande as="section">
            <h2 className="mb-2 text-sous-titre">{t("prevues")}</h2>
            {prevues.length === 0 ? (
              <p className="text-texte-doux">{t("aucunePrevue")}</p>
            ) : (
              <ul className="flex flex-col">
                {prevues.map((f) => (
                  <li key={f.id}>
                    <Link href={`/closures?day=${ecrireJour(f.dateDebut)}`} className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
                      <span className="font-semibold">{nomDe(f)}</span>
                      <span className="text-texte-doux">
                        {periode(f)}, {t(`portees.${porteeDe(f.creneaux)}`).toLowerCase()}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Carte>

          {aConfirmer.length > 0 && (
            <Carte grande as="section">
              <h2 className="mb-2 text-sous-titre">{t("fetes.titre")}</h2>
              <ul className="flex flex-col divide-y divide-ligne">
                {aConfirmer.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block font-semibold">{f.nom}</span>
                      <span className="block text-petit text-texte-doux">{t(f.approchee ? "fetes.approchee" : "fetes.fixe", { date: formaterJour(f.date) })}</span>
                    </span>
                    <span className="flex shrink-0 gap-1">
                      <Bouton
                        href={`/closures?${new URLSearchParams({ day: ecrireJour(f.date), holiday: f.id })}`}
                        variante="secondaire"
                      >
                        {t("fetes.oui")}
                        <span className="sr-only"> {t("fetes.ouiPour", { nom: f.nom })}</span>
                      </Bouton>
                      <form action={resterOuvert.bind(null, f.id)}>
                        <Bouton type="submit" variante="discret">
                          {t("fetes.non")}
                          <span className="sr-only"> {t("fetes.nonPour", { nom: f.nom })}</span>
                        </Bouton>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
            </Carte>
          )}
        </div>
      </div>
    </div>
  );
}

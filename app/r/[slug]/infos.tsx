import { CalendarCheck, CalendarOff, ChevronDown, MapPin, QrCode, UtensilsCrossed } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { aujourdhui, memeJour } from "@/lib/dates";
import { porteeDe } from "@/lib/fermetures/validation";
import { formaterJour } from "@/lib/format";
import { JOURS } from "@/lib/restaurant/profil";
import { lienCarte } from "@/lib/public/regles";
import type { lireVitrine } from "@/lib/public/restaurant";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";

const ETAPES = [
  { cle: "abonner", Icone: CalendarCheck },
  { cle: "montrer", Icone: QrCode },
  { cle: "manger", Icone: UtensilsCrossed },
] as const;
const QUESTIONS = ["absent", "fermeture", "reseau", "telephone"] as const;
const CRENEAUX = ["MIDI", "SOIR"] as const;

/** L'abonnement en trois étapes. */
export async function Etapes() {
  const t = await getTranslations("pagePublique.etapes");
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-titre">{t("titre")}</h2>
      <ol className="grid gap-3 sm:grid-cols-3">
        {ETAPES.map(({ cle, Icone }, i) => (
          <Carte key={cle} as="li" ton="attenue" className="flex items-start gap-4 sm:flex-col">
            <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
              <Icone size={24} />
            </span>
            <div>
              <h3 className="text-corps">{t("numero", { n: i + 1, titre: t(`${cle}.titre`) })}</h3>
              <p className="text-texte-doux">{t(`${cle}.texte`)}</p>
            </div>
          </Carte>
        ))}
      </ol>
    </section>
  );
}

type InfosProps = Pick<Awaited<ReturnType<typeof lireVitrine>>, "horaires" | "periode" | "fermetures"> & { nom: string; adresse: string | null };

/** Horaires de la semaine, fermetures annoncées et adresse. */
export async function Infos({ horaires, periode, fermetures, nom, adresse }: InfosProps) {
  const t = await getTranslations("pagePublique");
  const tFermeture = await getTranslations("accueilClient.fermeture");
  const numero = aujourdhui().getUTCDay() || 7;
  const heuresDe = (j: number) =>
    CRENEAUX.flatMap((c) => {
      const s = horaires[c];
      return s && (s.jours?.includes(j) ?? true) ? [t("heures", { debut: s.debut, fin: s.fin })] : [];
    });
  return (
    <section id="infos" className="flex scroll-mt-20 flex-col gap-5">
      <h2 className="text-titre">{t(periode ? "horairesRamadan" : "horaires")}</h2>
      {periode && <p className="-mt-3 text-texte-doux">{t("jusquau", { date: formaterJour(periode.dateFin) })}</p>}
      {fermetures.map((f) => {
        const portee = porteeDe(f.creneaux);
        return (
          <Carte key={`${f.dateDebut.getTime()}-${portee}`} ton="attenue" className="flex items-center gap-3 font-semibold">
            <CalendarOff aria-hidden size={22} className="shrink-0" />
            {memeJour(f.dateDebut, f.dateFin)
              ? tFermeture(`unJour.${portee}`, { date: formaterJour(f.dateDebut) })
              : tFermeture(`periode.${portee}`, { debut: formaterJour(f.dateDebut), fin: formaterJour(f.dateFin) })}
          </Carte>
        );
      })}
      <div className={`grid items-start gap-4 ${adresse ? "bureau:grid-cols-[3fr_2fr]" : ""}`}>
        <Carte grande>
          <dl className="flex flex-col">
            {JOURS.map((j) => {
              const heures = heuresDe(j);
              return (
                <div key={j} className={`flex items-start justify-between gap-4 border-b border-ligne py-2.5 last:border-0 ${j === numero ? "font-semibold" : ""}`}>
                  <dt className="flex flex-wrap items-center gap-2">
                    <span className="first-letter:uppercase">{t(`jours.${j}`)}</span>
                    {j === numero && <Badge ton="ambre">{t("aujourdhui")}</Badge>}
                  </dt>
                  <dd className="flex flex-col text-right tabular-nums">{heures.length > 0 ? heures.map((h) => <span key={h}>{h}</span>) : <span className="text-texte-doux">{t("ferme")}</span>}</dd>
                </div>
              );
            })}
          </dl>
        </Carte>
        {adresse && (
          <Carte grande className="flex flex-col items-start gap-4">
            <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-content">
              <MapPin size={24} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sous-titre">{t("trouver")}</h3>
              <p className="break-words">{adresse}</p>
            </div>
            <Bouton href={lienCarte(`${nom}, ${adresse}`)} variante="secondaire">
              {t("itineraire")}
            </Bouton>
          </Carte>
        )}
      </div>
    </section>
  );
}

/** Ce que l'on se demande avant de payer d'avance. Sans JavaScript. */
export async function Questions() {
  const t = await getTranslations("pagePublique.questions");
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-titre">{t("titre")}</h2>
      <div className="flex flex-col gap-3">
        {QUESTIONS.map((q) => (
          <details key={q} className="group rounded-box bg-surface">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-titre font-semibold [&::-webkit-details-marker]:hidden">
              {t(`${q}.question`)}
              <ChevronDown aria-hidden size={20} className="shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="px-4 pb-4 text-texte-doux">{t(`${q}.reponse`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

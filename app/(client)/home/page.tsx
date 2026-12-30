import type { Metadata } from "next";
import { CalendarOff, QrCode } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lireAccueil } from "@/lib/abonnements/client";
import { exigerClient } from "@/lib/auth/espaces";
import { memeJour } from "@/lib/dates";
import { formaterDate, formaterJour } from "@/lib/format";
import { Logo } from "@/components/logo";
import { Installation } from "@/components/pwa/installation";
import { Ambiance } from "@/components/ui/ambiance";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { JetonsRepas } from "@/components/ui/jetons-repas";
import { ChoixRestaurant } from "../choix-restaurant";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("accueilClient") };
}

/** Accueil du client : repas restants, date de fin, repas du jour (F-02) et fermetures à venir (F-12). */
export default async function AccueilPage({ searchParams }: { searchParams: Promise<{ restaurant?: string | string[] }> }) {
  const { utilisateur, restaurants } = await exigerClient();
  const t = await getTranslations("accueilClient");
  const tMotifs = await getTranslations("fermetures.motifs");

  // L'adresse ne fait que choisir parmi les restaurants de la session (règle absolue 1).
  const { restaurant: slug } = await searchParams;
  const restaurant = restaurants.find((r) => r.slug === slug) ?? restaurants[0];
  const { actifs, aVenir, dernier, fermetures } = await lireAccueil(utilisateur.id, restaurant.id);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-4 pb-1">
        <h1 className="min-w-0 text-titre break-words">{t("bonjour", { prenom: utilisateur.nom.split(" ")[0] })}</h1>
        <Logo variante="vert" largeur={88} priority />
      </header>

      <ChoixRestaurant page="/home" restaurants={restaurants} choisi={restaurant} />

      <Installation />

      {fermetures.map((f) => {
        const nom = f.precision ?? tMotifs(f.motif);
        const prolonge = actifs.find((a) => a.fermetures.has(f.id) && a.joursGagnes > 0);
        const creneau = f.creneaux.length === 2 ? "JOURNEE" : f.creneaux[0];
        return (
          <Carte key={f.id} as="section" ton="attenue" className="flex items-start gap-3">
            <CalendarOff aria-hidden size={22} className="mt-0.5 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-titre font-semibold">
                {memeJour(f.dateDebut, f.dateFin)
                  ? t(`fermeture.unJour.${creneau}`, { date: formaterJour(f.dateDebut) })
                  : t(`fermeture.periode.${creneau}`, { debut: formaterJour(f.dateDebut), fin: formaterJour(f.dateFin) })}
              </h2>
              <p className="break-words">{nom}</p>
              {prolonge && <p className="text-petit">{t("fermeture.nouvelleFin", { date: formaterDate(prolonge.dateFin) })}</p>}
            </div>
          </Carte>
        );
      })}

      {actifs.map((a, i) => (
        <Ambiance key={a.id} nom="marque" as="section" className="flex flex-col gap-5 rounded-bloc p-5">
          <div>
            <h2 className="font-titre text-sous-titre font-semibold break-words">{a.nomFormule}</h2>
            <p>
              {t("jusquau", { date: formaterJour(a.dateFin) })}
              {a.joursGagnes > 0 && ` ${t("joursGagnes", { n: a.joursGagnes })}`}
            </p>
          </div>
          {a.repasRestants !== null && a.nombreRepas !== null ? (
            <>
              <p className="flex items-end gap-3 font-titre font-semibold">
                <span className="text-geant text-accent tabular-nums">{a.repasRestants}</span>
                <span className="pb-2 text-sous-titre">{t("restants", { n: a.repasRestants, total: a.nombreRepas })}</span>
              </p>
              <JetonsRepas restants={a.repasRestants} total={a.nombreRepas} />
            </>
          ) : (
            <p className="font-titre text-titre font-semibold text-accent">{t("illimite")}</p>
          )}
          <p>{t("repasDuJour", { n: a.repasDuJour, max: a.maxParJour })}</p>
          {i === 0 && (
            <Bouton href={`/my-qr?restaurant=${encodeURIComponent(restaurant.slug)}`} variante="secondaire" taille="grand" pleineLargeur>
              <QrCode aria-hidden size={22} />
              {t("afficherQr")}
            </Bouton>
          )}
        </Ambiance>
      ))}

      {actifs.length === 0 && aVenir.length === 0 && (
        <Carte grande as="section" className="flex flex-col gap-2">
          <h2 className="text-sous-titre">{t(dernier ? `termine.${dernier.statut === "EPUISE" ? "EPUISE" : "EXPIRE"}` : "termine.aucun")}</h2>
          {dernier && <p className="text-texte-doux">{t("termine.detail", { formule: dernier.nomFormule, date: formaterDate(dernier.dateFin) })}</p>}
          <p>{t("termine.renouveler", { restaurant: restaurant.nom })}</p>
        </Carte>
      )}

      {aVenir.map((a, i) => (
        <Carte key={a.id} as="section">
          <h2 className="text-petit font-normal text-texte-doux">{t("aVenir")}</h2>
          <p className="font-titre font-semibold break-words">{a.nomFormule}</p>
          <p>{t("aVenirDates", { debut: formaterJour(a.dateDebut), fin: formaterJour(a.dateFin) })}</p>
          {actifs.length === 0 && i === 0 && (
            <div className="mt-3 flex flex-col gap-3">
              <p>{t("demarreAuRepas")}</p>
              <Bouton href={`/my-qr?restaurant=${encodeURIComponent(restaurant.slug)}`} taille="grand" pleineLargeur>
                <QrCode aria-hidden size={22} />
                {t("afficherQr")}
              </Bouton>
            </div>
          )}
        </Carte>
      ))}
    </div>
  );
}

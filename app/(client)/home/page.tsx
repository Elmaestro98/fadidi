import type { Metadata } from "next";
import { CalendarClock, CalendarOff, QrCode } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lireAccueil } from "@/lib/abonnements/client";
import { lirePhotoClient } from "@/lib/abonnements/photo-client";
import { exigerClient } from "@/lib/auth/espaces";
import { memeJour } from "@/lib/dates";
import { porteeDe } from "@/lib/fermetures/validation";
import { formaterDate, formaterJour } from "@/lib/format";
import { Logo } from "@/components/logo";
import { Notifications } from "@/components/pwa/notifications";
import { activerNotifications, desactiverNotifications, essayerNotifications } from "../notifications";
import { Installation } from "@/components/pwa/installation";
import { Ambiance } from "@/components/ui/ambiance";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { LogoRestaurant } from "@/components/ui/logo-restaurant";
import { Pastille } from "@/components/ui/pastille";
import { ChoixRestaurant } from "../choix-restaurant";
import { CarteAbonnement } from "./carte-abonnement";
import { CarteRamadan } from "./carte-ramadan";
import { MenuClient } from "./menu-client";

const ACTIONS_PUSH = { activer: activerNotifications, desactiver: desactiverNotifications, essayer: essayerNotifications };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("accueilClient") };
}

/** Accueil du client : repas restants, date de fin, repas du jour (F-02), menu (F-49) et fermetures à venir (F-12). */
export default async function AccueilPage({ searchParams }: { searchParams: Promise<{ restaurant?: string | string[] }> }) {
  const { utilisateur, restaurants } = await exigerClient();
  const t = await getTranslations("accueilClient");
  const tMotifs = await getTranslations("fermetures.motifs");

  // L'adresse ne fait que choisir parmi les restaurants de la session (règle absolue 1).
  const { restaurant: slug } = await searchParams;
  const restaurant = restaurants.find((r) => r.slug === slug) ?? restaurants[0];
  const [{ actifs, aVenir, dernier, fermetures }, photo] = await Promise.all([lireAccueil(utilisateur.id, restaurant.id), lirePhotoClient(restaurant.id, utilisateur.id)]);

  const [principal, ...autres] = actifs;
  const prochain = aVenir.at(0);
  const qr = (
    <Bouton href={`/my-qr?restaurant=${encodeURIComponent(restaurant.slug)}`} taille="grand" pleineLargeur>
      <QrCode aria-hidden size={22} />
      {t("afficherQr")}
    </Bouton>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Bandeau vert jusqu'aux bords : on annule les marges du gabarit de l'espace client. */}
      <Ambiance nom="marque" as="section" className="-mx-4 -mt-6 flex flex-col gap-6 rounded-b-bloc px-5 pt-6 pb-6">
        <header className="flex items-center gap-3">
          <Pastille nom={utilisateur.nom} photo={photo} ton="ambre" grande />
          <div className="min-w-0 flex-1">
            <h1 className="text-sous-titre break-words">{t("bonjour", { prenom: utilisateur.nom.split(" ")[0] })}</h1>
            <p className="text-petit break-words text-texte-doux">{restaurant.nom}</p>
          </div>
          {restaurant.logoUrl ? <LogoRestaurant logo={restaurant.logoUrl} priority /> : <Logo variante="creme" largeur={72} priority className="shrink-0" />}
        </header>

        <ChoixRestaurant page="/home" restaurants={restaurants} choisi={restaurant} />

        {principal ? (
          <>
            <CarteAbonnement abonnement={principal} renouvele={aVenir.length > 0} />
            {qr}
          </>
        ) : prochain ? (
          <>
            <div>
              <p className="text-petit text-texte-doux">{t("aVenir")}</p>
              <h2 className="text-titre break-words">{prochain.nomFormule}</h2>
              <p>{t("aVenirDates", { debut: formaterJour(prochain.dateDebut), fin: formaterJour(prochain.dateFin) })}</p>
              <p className="mt-2 font-semibold">{t("demarreAuRepas")}</p>
            </div>
            {qr}
          </>
        ) : (
          <div className="flex flex-col gap-2">
            <h2 className="text-titre">{t(dernier ? `termine.${dernier.statut === "EPUISE" ? "EPUISE" : "EXPIRE"}` : "termine.aucun")}</h2>
            {dernier && <p className="text-texte-doux">{t("termine.detail", { formule: dernier.nomFormule, date: formaterDate(dernier.dateFin) })}</p>}
            <p className="font-semibold">{t("termine.renouveler", { restaurant: restaurant.nom })}</p>
          </div>
        )}
      </Ambiance>

      <Installation />
      <Notifications espace="client" actions={ACTIONS_PUSH} />

      <CarteRamadan restaurantId={restaurant.id} creneaux={[...actifs, ...aVenir].flatMap((a) => a.creneaux)} />

      {fermetures.map((f) => {
        const nom = f.precision ?? tMotifs(f.motif);
        const prolonge = actifs.find((a) => a.fermetures.has(f.id) && a.joursGagnes > 0);
        const creneau = porteeDe(f.creneaux);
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

      <MenuClient clientId={utilisateur.id} restaurant={restaurant} />

      {autres.map((a) => (
        <Ambiance key={a.id} nom="marque" as="section" className="rounded-bloc p-5">
          <CarteAbonnement abonnement={a} renouvele={aVenir.length > 0} />
        </Ambiance>
      ))}

      {(principal ? aVenir : aVenir.slice(1)).map((a) => (
        <Carte key={a.id} as="section" className="flex items-center gap-3">
          <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-field bg-base-200">
            <CalendarClock size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-petit font-normal text-texte-doux">{t("aVenir")}</h2>
            <p className="font-titre font-semibold break-words">{a.nomFormule}</p>
            <p className="text-petit">{t("aVenirDates", { debut: formaterJour(a.dateDebut), fin: formaterJour(a.dateFin) })}</p>
          </div>
        </Carte>
      ))}
    </div>
  );
}

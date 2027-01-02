import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { lireAccueil } from "@/lib/abonnements/client";
import { formaterJour } from "@/lib/format";
import { exigerClient } from "@/lib/auth/espaces";
import { Ambiance } from "@/components/ui/ambiance";
import { Bouton } from "@/components/ui/bouton";
import { Pastille } from "@/components/ui/pastille";
import { ChoixRestaurant } from "../choix-restaurant";
import { ConfirmationRepas } from "./confirmation-repas";
import { QrRepas } from "./qr-repas";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("monQr") };
}

/** « Mon QR code » : le code que le serveur scanne à chaque repas (F-03, maquette client/02). */
export default async function MonQrPage({ searchParams }: { searchParams: Promise<{ restaurant?: string | string[] }> }) {
  const { utilisateur, restaurants } = await exigerClient();
  const t = await getTranslations("monQr");
  const { confirmation, ui } = await getMessages();
  const { restaurant: slug } = await searchParams;
  const restaurant = restaurants.find((r) => r.slug === slug) ?? restaurants[0];
  // Ancien abonnement épuisé, suivant déjà payé : le scan le démarre tout de suite, il faut donc le QR.
  const { actifs, aVenir } = await lireAccueil(utilisateur.id, restaurant.id);
  const courant = actifs.at(0) ?? aVenir.at(0);
  const pause = actifs.at(0)?.pause ?? null;

  return (
    // Plein écran vert : on annule les marges du gabarit de l'espace client.
    <Ambiance nom="marque" className="-mx-4 -mt-6 -mb-28 flex min-h-dvh flex-col gap-5 px-4 pt-6 pb-32">
      {/* Hors de la partie QR : après le dernier repas, le QR disparaît mais la confirmation doit rester. */}
      <NextIntlClientProvider messages={{ confirmation, ui }}>
        <ConfirmationRepas />
      </NextIntlClientProvider>
      <header className="flex items-center gap-3 px-2">
        <Pastille nom={utilisateur.nom} ton="ambre" />
        <div className="min-w-0 flex-1">
          <h1 className="font-titre text-sous-titre font-semibold break-words">{utilisateur.nom}</h1>
          <p>{restaurant.nom}</p>
        </div>
        {courant && courant.repasRestants !== null && (
          <p className="text-right font-titre">
            <span className="block text-titre font-semibold text-accent tabular-nums">{courant.repasRestants}</span>
            <span className="text-petit">{t("repas", { n: courant.repasRestants })}</span>
          </p>
        )}
      </header>

      <ChoixRestaurant page="/my-qr" restaurants={restaurants} choisi={restaurant} />

      {pause ? (
        // Le scan serait refusé : on le dit avant que le client fasse la queue.
        <section className="flex flex-col items-center gap-4 pt-10 text-center">
          <h2 className="text-titre">{t("pause", { date: formaterJour(pause.dateFin) })}</h2>
          <p>{t("pauseAide", { restaurant: restaurant.nom })}</p>
          <Bouton href={`/home?restaurant=${encodeURIComponent(restaurant.slug)}`}>{t("accueil")}</Bouton>
        </section>
      ) : courant ? (
        <>
          <Ambiance nom="claire" as="section" className="rounded-bloc bg-surface p-4">
            <QrRepas
              utilisateurId={utilisateur.id}
              restaurantId={restaurant.id}
              textes={{ image: t("image"), preparation: t("preparation"), nouveau: String(t.raw("nouveau")), erreur: t("erreur"), reessayer: t("reessayer") }}
            />
          </Ambiance>
          <div className="text-center">
            <p className="font-titre text-sous-titre font-semibold">{t("montrez")}</p>
            <p>{t("horsLigne")}</p>
          </div>
        </>
      ) : (
        <section className="flex flex-col items-center gap-4 pt-10 text-center">
          <h2 className="text-titre">{t("aucun")}</h2>
          <p>{t("renouveler", { restaurant: restaurant.nom })}</p>
          <Bouton href={`/home?restaurant=${encodeURIComponent(restaurant.slug)}`}>{t("accueil")}</Bouton>
        </section>
      )}
    </Ambiance>
  );
}

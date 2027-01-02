import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ajouterJours, aujourdhui, memeJour } from "@/lib/dates";
import { getEnv } from "@/lib/env";
import { formaterFcfa, formaterJourSemaine } from "@/lib/format";
import { estFerme } from "@/lib/menu/service";
import { lienPublic, lienWhatsapp, lireOuverture, prochaineOuverture, servicesDuJour } from "@/lib/public/regles";
import { lireRestaurantPublic, lireVitrine } from "@/lib/public/restaurant";
import { CRENEAUX } from "@/lib/restaurant/profil";
import { Bouton } from "@/components/ui/bouton";
import { Compteur } from "./compteur";
import { Entete } from "./entete";
import { Formules } from "./formules";
import { Etapes, Infos, Questions } from "./infos";
import { MenuPublic } from "./menu-public";

// Le menu, les horaires et la mise en ligne changent à tout moment.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ from?: string | string[] }> };

/** Titre, texte et photo de l'aperçu quand le lien est envoyé sur WhatsApp. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const restaurant = await lireRestaurantPublic((await params).slug);
  if (!restaurant) return {};
  const t = await getTranslations("pagePublique");
  const { menus } = await lireVitrine(restaurant);
  const photo = menus.flatMap((m) => m.plats).find((p) => p.plat.photoCle)?.plat.photoCle;
  const description = t("description", { restaurant: restaurant.nom });
  const base = getEnv().APP_URL;
  return {
    metadataBase: new URL(base),
    title: restaurant.nom,
    description,
    alternates: { canonical: lienPublic(base, restaurant.slug) },
    openGraph: { type: "website", locale: "fr_SN", title: restaurant.nom, description, url: lienPublic(base, restaurant.slug), images: photo ? [`/photos/${photo}`] : undefined },
  };
}

/** Vitrine du restaurant, sans connexion : menu, formules et prix, horaires, adresse, WhatsApp (cahier 4.6). */
export default async function PagePublique({ params, searchParams }: Props) {
  const restaurant = await lireRestaurantPublic((await params).slug);
  if (!restaurant) notFound();
  const { from } = await searchParams;
  const t = await getTranslations("pagePublique");
  const vitrine = await lireVitrine(restaurant);
  const { formules, menus, horaires, fermetures } = vitrine;

  const auj = aujourdhui();
  const fermesLe = (jour: Date) => CRENEAUX.filter((c) => estFerme(fermetures, jour, c));
  const ouverture = lireOuverture(servicesDuJour(horaires, auj, fermesLe(auj)), new Date());
  const texteOuverture = () => {
    if (ouverture.etat !== "ferme") return t(`ouverture.${ouverture.etat}`, { heure: ouverture.heure });
    const suite = prochaineOuverture(horaires, auj, fermesLe);
    if (!suite) return t("ouverture.ferme");
    if (memeJour(suite.jour, ajouterJours(auj, 1))) return t("ouverture.demain", { heure: suite.heure });
    return t("ouverture.plusTard", { jour: formaterJourSemaine(suite.jour), heure: suite.heure });
  };
  const ecrire = (texte: string) => (restaurant.whatsapp ? lienWhatsapp(restaurant.whatsapp, texte) : null);
  const contact = ecrire(t("message", { restaurant: restaurant.nom }));
  const plat = menus.flatMap((m) => m.plats).find((p) => !p.epuise && p.plat.photoCle)?.plat;
  const prix = formules.length > 0 ? t("des", { prix: formaterFcfa(formules[0].prixFcfa) }) : null;
  const rubriques = [menus.length > 0 && "menu", formules.length > 0 && "formules", "infos"].filter((r) => r !== false) as ("menu" | "formules" | "infos")[];

  return (
    <>
      <Compteur slug={restaurant.slug} source={from === "image" ? "image" : "lien"} />
      <Entete
        nom={restaurant.nom}
        logo={restaurant.logoUrl}
        adresse={restaurant.adresse}
        lien={lienPublic(getEnv().APP_URL, restaurant.slug)}
        photo={plat?.photoCle ? { cle: plat.photoCle, nom: plat.nom } : null}
        ouverture={{ ouvert: ouverture.etat === "ouvert", texte: texteOuverture() }}
        prix={prix}
        contact={contact}
      />

      <nav aria-label={t("rubriques.label")} className="sticky top-0 z-20 bg-base-100">
        <ul className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
          {rubriques.map((r) => (
            <li key={r}>
              <a href={`#${r}`} className="flex min-h-11 items-center rounded-full bg-base-200 px-4 font-titre font-semibold whitespace-nowrap transition-colors hover:bg-base-300">
                {t(`rubriques.${r}`)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main className="mx-auto flex max-w-5xl flex-col gap-12 px-4 pt-6 pb-10">
        {menus.length > 0 && <MenuPublic menus={menus} periode={vitrine.periodeOuverte} />}
        {formules.length > 0 && <Formules formules={formules} ecrire={ecrire} restaurant={restaurant.nom} />}
        <Etapes />
        <Infos horaires={horaires} periode={vitrine.periode} fermetures={fermetures} nom={restaurant.nom} adresse={restaurant.adresse} />
        <Questions />
        <footer className="flex flex-col items-center gap-2 border-t border-ligne pt-6 text-center">
          <Bouton href="/sign-in" variante="discret">
            {t("dejaAbonne")}
          </Bouton>
          <p className="text-petit text-texte-doux">{t("propulse")}</p>
        </footer>
      </main>

      {/* Sur téléphone, écrire au restaurant reste sous le pouce, où que l'on soit dans la page. */}
      {contact && (
        <div className="sticky bottom-0 z-20 flex items-center justify-between gap-3 border-t border-ligne bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
          <p className="min-w-0 font-titre font-semibold">{prix ?? restaurant.nom}</p>
          <Bouton href={contact} className="shrink-0">
            <MessageCircle aria-hidden size={20} />
            {t("ecrireCourt")}
          </Bouton>
        </div>
      )}
    </>
  );
}

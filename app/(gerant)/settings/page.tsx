import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { COULEURS_PROPOSEES, HORAIRES_PROPOSES, lireCouleurs, lireHoraires } from "@/lib/restaurant/profil";
import { getEnv } from "@/lib/env";
import { lienLisible, lienPublic } from "@/lib/public/regles";
import { lireVisites } from "@/lib/public/restaurant";
import { formaterTelephone } from "@/lib/telephone";
import { db } from "@/lib/db";
import { clePublique } from "@/lib/notifications/envoi";
import { Notifications } from "@/components/pwa/notifications";
import { photosActives } from "@/lib/photos/stockage";
import { ChoixAlertes } from "./choix-alertes";
import { ChoixLogo } from "./choix-logo";
import { activerAppareil, desactiverAppareil, essayerAppareil } from "./notifications";
import { FormulaireProfil } from "./formulaire-profil";
import { PagePublique } from "./page-publique";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("reglages") };
}

const ACTIONS_PUSH = { activer: activerAppareil, desactiver: desactiverAppareil, essayer: essayerAppareil };

/** Réglages : page publique, notifications, profil du restaurant (F-47). */
export default async function ReglagesPage() {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const membre = await db.membre.findFirst({ where: { utilisateurId: utilisateur.id, restaurantId: restaurant.id, role: "GERANT" }, select: { alertes: true } });
  const t = await getTranslations("reglages");
  const tPages = await getTranslations("pages");
  const lien = lienPublic(getEnv().APP_URL, restaurant.slug);
  const horaires = lireHoraires(restaurant.horaires);
  const service = (c: "MIDI" | "SOIR") => ({ ...(horaires?.[c] ?? HORAIRES_PROPOSES[c]), servi: horaires === null || horaires[c] !== null });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("reglages")}</h1>
        <p className="text-texte-doux">{t("sousTitre")}</p>
      </header>
      {photosActives() && <ChoixLogo logo={restaurant.logoUrl} />}
      <PagePublique enLigne={restaurant.pagePublique} lien={lien} lienLisible={lienLisible(lien)} avecWhatsapp={restaurant.whatsapp !== null} visites={await lireVisites(restaurant.id)} />
      {clePublique() && (
        <div className="grid max-w-4xl items-start gap-5 bureau:grid-cols-2">
          <Notifications espace="gerant" actions={ACTIONS_PUSH} permanente />
          <ChoixAlertes enregistrees={membre?.alertes ?? []} />
        </div>
      )}
      <FormulaireProfil
        valeurs={{ nom: restaurant.nom, adresse: restaurant.adresse ?? "", whatsapp: restaurant.whatsapp ? formaterTelephone(restaurant.whatsapp) : "", services: { MIDI: service("MIDI"), SOIR: service("SOIR") }, couleurs: lireCouleurs(restaurant.couleurs) ?? COULEURS_PROPOSEES }}
        horairesEnregistres={horaires !== null}
      />
    </div>
  );
}

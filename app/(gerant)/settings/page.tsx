import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { COULEURS_PROPOSEES, HORAIRES_PROPOSES, lireCouleurs, lireHoraires } from "@/lib/restaurant/profil";
import { FormulaireProfil } from "./formulaire-profil";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("reglages") };
}

/** Réglages : profil du restaurant (F-47). */
export default async function ReglagesPage() {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("reglages");
  const tPages = await getTranslations("pages");
  const horaires = lireHoraires(restaurant.horaires);
  const service = (c: "MIDI" | "SOIR") => ({ ...(horaires?.[c] ?? HORAIRES_PROPOSES[c]), servi: horaires === null || horaires[c] !== null });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("reglages")}</h1>
        <p className="text-texte-doux">{t("sousTitre")}</p>
      </header>
      <FormulaireProfil
        valeurs={{ nom: restaurant.nom, adresse: restaurant.adresse ?? "", services: { MIDI: service("MIDI"), SOIR: service("SOIR") }, couleurs: lireCouleurs(restaurant.couleurs) ?? COULEURS_PROPOSEES }}
        horairesEnregistres={horaires !== null}
      />
    </div>
  );
}

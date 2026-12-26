import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";
import { Ambiance } from "@/components/ui/ambiance";
import { Scanner } from "./scanner";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("scanner") };
}

/** Écran principal du serveur : scanner un repas (maquette serveur/01). */
export default async function ScannerPage() {
  const { utilisateur, restaurant } = await exigerEquipe("serveur");
  const auj = aujourdhui();
  const servis = await db.repas.count({
    where: { restaurantId: restaurant.id, serveurId: utilisateur.id, dateHeure: { gte: auj, lt: ajouterJours(auj, 1) }, corrections: { none: {} } },
  });
  return (
    <Ambiance nom="nuit" as="main">
      <Scanner restaurant={restaurant.nom} servis={servis} />
    </Ambiance>
  );
}

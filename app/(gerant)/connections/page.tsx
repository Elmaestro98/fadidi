import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lireDemandesLien } from "@/lib/auth/demandes-lien";
import { exigerEquipe } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { getEnv } from "@/lib/env";
import { ecrireJour } from "@/lib/fermetures/validation";
import { lienLisible } from "@/lib/public/regles";
import { lireVersion } from "@/lib/stats/direct";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { TitreSection } from "@/components/ui/titre-section";
import { Actualiser } from "../dashboard/actualiser";
import { ListeDemandes } from "../liste-demandes";
import { LienReconnexion } from "./lien-reconnexion";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("reconnexion") };
}

/** Reconnecter les clients du restaurant : demandes en attente, et adresse à leur donner (F-13). */
export default async function ConnexionsPage() {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("reconnexion");
  const tPages = await getTranslations("pages");
  // Avant la lecture : une demande arrivée entre-temps provoquera une nouvelle mise à jour.
  const version = await lireVersion(restaurant.clerkOrgId);
  const demandes = await lireDemandesLien(restaurant.id);
  const lien = new URL("/connect", getEnv().APP_URL).toString();

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Actualiser version={version} jour={ecrireJour(aujourdhui())} />
      <header>
        <h1 className="text-titre">{tPages("reconnexion")}</h1>
        <p className="text-texte-doux">{t("sousTitre")}</p>
      </header>
      <Carte grande as="section" className="flex flex-col gap-4">
        <TitreSection icone={<MessageCircle size={20} />} titre={t("demandes")} aide={t("demandesAide")} />
        {demandes.length > 0 ? <ListeDemandes demandes={demandes} /> : <p className="text-texte-doux">{t("aucune")}</p>}
        <div className="flex flex-col items-start gap-2">
          <p>{t("sansDemande")}</p>
          <Bouton href="/subscribers" variante="discret">
            {t("voirAbonnes")}
          </Bouton>
        </div>
      </Carte>
      <LienReconnexion lien={lien} lisible={lienLisible(lien)} />
    </div>
  );
}

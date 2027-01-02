import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { exigerEquipe } from "@/lib/auth/espaces";
import { dateFinSiVendue, lireFermeturesAVenir, lireRenouvellement } from "@/lib/abonnements/vente";
import { formaterDate, formaterFcfa } from "@/lib/format";
import { formaterTelephone } from "@/lib/telephone";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { FormulaireVente, type FormuleEnVente } from "./formulaire-vente";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("vendre") };
}

/** Vendre un abonnement, étape 1 (F-42, maquette gerant/02). */
export default async function VendrePage({ searchParams }: { searchParams: Promise<{ client?: string | string[] }> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("vente");
  const tPages = await getTranslations("pages");

  // « Renouveler » depuis une fiche : on préremplit, seulement si c'est un client de CE restaurant.
  const { client: clientId } = await searchParams;

  const [formules, fermetures, client] = await Promise.all([
    db.formule.findMany({ where: { restaurantId: restaurant.id, archiveeLe: null }, orderBy: { prixFcfa: "asc" } }),
    lireFermeturesAVenir(restaurant.id),
    typeof clientId === "string"
      ? db.utilisateur.findFirst({
          where: { id: clientId, membres: { some: { restaurantId: restaurant.id, role: Role.CLIENT } } },
          select: { id: true, nom: true, telephone: true },
        })
      : null,
  ]);

  const renouvellement = client?.telephone ? await lireRenouvellement(restaurant.id, client.id, client.telephone) : null;

  const enVente: FormuleEnVente[] = formules.map((f) => {
    const creneaux = t(`creneaux.${f.creneaux.length === 2 ? "MIDI_SOIR" : f.creneaux[0]}`);
    const validite = t(f.nombreRepas === null ? "validiteDuree" : "validite", { n: f.dureeJours });
    return {
      id: f.id,
      nom: f.nom,
      detail: `${validite}, ${creneaux}`,
      prix: formaterFcfa(f.prixFcfa),
      prixFcfa: f.prixFcfa,
      nombreRepas: f.nombreRepas,
      dateFin: formaterDate(dateFinSiVendue(f, fermetures).dateFin),
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("vendre")}</h1>
        <p className="text-texte-doux">{t("etape1")}</p>
      </header>
      {enVente.length === 0 ? (
        <Carte className="flex flex-col items-start gap-4">
          <p>{t("aucuneFormule")}</p>
          <Bouton href="/plans/new">{t("creerFormule")}</Bouton>
        </Carte>
      ) : (
        <FormulaireVente
          cle={randomUUID()}
          restaurant={restaurant.nom}
          formules={enVente}
          client={{ nom: client?.nom ?? "", telephone: client?.telephone ? formaterTelephone(client.telephone) : "" }}
          renouvellementInitial={renouvellement}
        />
      )}
    </div>
  );
}

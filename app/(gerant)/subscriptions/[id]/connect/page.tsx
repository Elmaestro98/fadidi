import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NaturePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { aujourdhui } from "@/lib/dates";
import { exigerEquipe } from "@/lib/auth/espaces";
import { lirePhotoClient } from "@/lib/abonnements/photo-client";
import { resteAPayer } from "@/lib/abonnements/reste";
import { formaterDate, formaterFcfa } from "@/lib/format";
import { photosActives } from "@/lib/photos/stockage";
import { Ambiance } from "@/components/ui/ambiance";
import { Carte } from "@/components/ui/carte";
import { PhotoClient } from "../../../photo-client";
import { QrConnexion } from "../../../qr-connexion";
import { creerQrConnexion } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("vendre") };
}

/** Vendre un abonnement, étape 2 : le client scanne son QR de connexion (F-54). */
export default async function ConnecterClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const { id } = await params;
  const t = await getTranslations("vente");
  const tPages = await getTranslations("pages");

  const abonnement = await db.abonnement.findFirst({
    where: { id, restaurantId: restaurant.id },
    include: {
      client: { select: { nom: true } },
      paiements: { where: { restaurantId: restaurant.id }, orderBy: { payeLe: "asc" } },
    },
  });
  if (!abonnement) notFound();

  // Page rechargée après le scan : ne pas refaire un code pour un client déjà connecté.
  const dejaConnecte = await db.jetonConnexion.count({
    where: { restaurantId: restaurant.id, utilisateurId: abonnement.clientId, utiliseLe: { gte: abonnement.createdAt } },
  });
  const paiement = abonnement.paiements.find((p) => p.nature === NaturePaiement.ENCAISSEMENT);
  const reste = resteAPayer(abonnement, abonnement.paiements);
  const photo = await lirePhotoClient(restaurant.id, abonnement.clientId);

  const lignes = [
    ...(abonnement.dateDebut > aujourdhui() ? [[t("aPartirDu"), formaterDate(abonnement.dateDebut)]] : []),
    [t("jusquau"), formaterDate(abonnement.dateFin)],
    ...(paiement ? [[t("moyen"), t(`moyens.${paiement.moyen}`)]] : []),
    [t("total"), formaterFcfa(abonnement.prixFcfa)],
    ...(reste > 0 ? [[t("reste"), formaterFcfa(reste)]] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{abonnement.repris ? t("connecter") : tPages("vendre")}</h1>
        <p className="text-texte-doux">{abonnement.repris ? abonnement.client.nom : t("etape2")}</p>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <QrConnexion textes="vente" creer={creerQrConnexion.bind(null, abonnement.id)} nom={abonnement.client.nom} dejaConnecte={dejaConnecte > 0} suite="/subscriptions/new" />
        <div className="flex min-w-0 flex-col gap-5">
          <Ambiance nom="marque" as="section" className="flex flex-col gap-6 rounded-bloc p-5 bureau:p-6">
            <div>
              <h2 className="text-petit font-normal">{t("qr.enregistree")}</h2>
              <p className="font-titre text-titre font-semibold break-words">{abonnement.client.nom}</p>
            </div>
            <p className="font-titre text-sous-titre font-semibold text-accent">{abonnement.nomFormule}</p>
            <dl className="flex flex-col gap-2.5">
              {lignes.map(([libelle, valeur]) => (
                <div key={libelle} className="flex justify-between gap-4">
                  <dt>{libelle}</dt>
                  <dd className="text-right font-semibold tabular-nums">{valeur}</dd>
                </div>
              ))}
            </dl>
          </Ambiance>
          {photosActives() && (
            <Carte grande as="section" className="flex flex-col gap-3">
              <h2 className="text-sous-titre">{t("photo")}</h2>
              <PhotoClient clientId={abonnement.clientId} nom={abonnement.client.nom} photo={photo} />
            </Carte>
          )}
        </div>
      </div>
    </div>
  );
}

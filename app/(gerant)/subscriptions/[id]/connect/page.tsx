import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NaturePaiement } from "@prisma/client";
import { db } from "@/lib/db";
import { aujourdhui } from "@/lib/dates";
import { exigerEquipe } from "@/lib/auth/espaces";
import { formaterDate, formaterFcfa } from "@/lib/format";
import { Ambiance } from "@/components/ui/ambiance";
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
      paiements: { where: { nature: NaturePaiement.ENCAISSEMENT }, orderBy: { payeLe: "asc" }, take: 1 },
    },
  });
  if (!abonnement) notFound();

  // Page rechargée après le scan : ne pas refaire un code pour un client déjà connecté.
  const dejaConnecte = await db.jetonConnexion.count({
    where: { restaurantId: restaurant.id, utilisateurId: abonnement.clientId, utiliseLe: { gte: abonnement.createdAt } },
  });
  const paiement = abonnement.paiements.at(0);

  const lignes = [
    ...(abonnement.dateDebut > aujourdhui() ? [[t("aPartirDu"), formaterDate(abonnement.dateDebut)]] : []),
    [t("jusquau"), formaterDate(abonnement.dateFin)],
    ...(paiement ? [[t("moyen"), t(`moyens.${paiement.moyen}`)]] : []),
    [t("total"), formaterFcfa(abonnement.prixFcfa)],
  ];

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{tPages("vendre")}</h1>
        <p className="text-texte-doux">{t("etape2")}</p>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <QrConnexion textes="vente" creer={creerQrConnexion.bind(null, abonnement.id)} nom={abonnement.client.nom} dejaConnecte={dejaConnecte > 0} suite="/subscriptions/new" />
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
      </div>
    </div>
  );
}

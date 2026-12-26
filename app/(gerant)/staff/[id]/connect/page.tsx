import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { exigerEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { QrConnexion } from "../../../qr-connexion";
import { creerQrEquipe } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("personnel.qr");
  return { title: t("page") };
}

/** Un membre de l'équipe scanne son QR de connexion (F-46). */
export default async function ConnecterPersonnePage({ params }: { params: Promise<{ id: string }> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const { id } = await params;
  const t = await getTranslations("personnel");
  const tRoles = await getTranslations("roles");

  const membre = await db.membre.findFirst({
    where: { id, restaurantId: restaurant.id, actif: true, role: { in: [Role.SERVEUR, Role.CUISINE] } },
    select: { role: true, utilisateurId: true, utilisateur: { select: { nom: true } } },
  });
  if (!membre) notFound();
  const { nom } = membre.utilisateur;

  // Page rechargée juste après le scan : ne pas refaire un code pour rien.
  const dejaConnecte = await db.jetonConnexion.count({
    where: { restaurantId: restaurant.id, utilisateurId: membre.utilisateurId, utiliseLe: { gte: new Date(Date.now() - 2 * 60_000) } },
  });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-titre">{t("qr.page")}</h1>
        <p className="text-texte-doux">
          {nom} · {tRoles(membre.role)}
        </p>
      </header>
      <QrConnexion textes="personnel" creer={creerQrEquipe.bind(null, id)} nom={nom} dejaConnecte={dejaConnecte > 0} suite="/staff" />
    </div>
  );
}

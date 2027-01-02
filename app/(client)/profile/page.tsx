import type { Metadata } from "next";
import { Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { exigerClient } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { formaterDate } from "@/lib/format";
import { lireAppareils } from "@/lib/qr/appareil";
import { formaterTelephone } from "@/lib/telephone";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { Notifications } from "@/components/pwa/notifications";
import { activerNotifications, desactiverNotifications, essayerNotifications } from "../notifications";
import { Installation } from "@/components/pwa/installation";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { Pastille } from "@/components/ui/pastille";
import { SectionPause } from "./section-pause";

const ACTIONS_PUSH = { activer: activerNotifications, desactiver: desactiverNotifications, essayer: essayerNotifications };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("profil") };
}

/** Profil du client : numéros (F-14), restaurants, téléphones connectés (F-55). */
export default async function ProfilPage() {
  const { utilisateur, restaurants } = await exigerClient();
  const t = await getTranslations("profilClient");
  const { appareils, actuelId } = await lireAppareils(utilisateur.id);
  const photos = await db.membre.findMany({ where: { utilisateurId: utilisateur.id, role: "CLIENT", restaurantId: { in: restaurants.map((r) => r.id) }, photoCle: { not: null } }, select: { restaurantId: true, photoCle: true } });
  const numeros = [utilisateur.telephone, utilisateur.telephone2].filter((n) => n !== null);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-4 pb-1">
        <Pastille nom={utilisateur.nom} ton="ambre" grande />
        <h1 className="min-w-0 text-titre break-words">{utilisateur.nom}</h1>
      </header>

      <Carte grande as="section" className="flex flex-col gap-2">
        <h2 className="text-sous-titre">{t("numeros")}</h2>
        {numeros.map((n) => (
          <p key={n} className="font-semibold tabular-nums">
            {formaterTelephone(n)}
          </p>
        ))}
        <p className="text-petit text-texte-doux">{t("numerosAide")}</p>
      </Carte>

      <Carte grande as="section" className="flex flex-col gap-2">
        <h2 className="text-sous-titre">{t("restaurants")}</h2>
        <ul className="flex flex-col divide-y divide-ligne">
          {restaurants.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.nom}</p>
                {r.adresse && <p className="text-petit text-texte-doux">{r.adresse}</p>}
              </div>
              {photos
                .filter((p) => p.restaurantId === r.id)
                .map((p) => (
                  <Pastille key={r.id} nom={utilisateur.nom} photo={p.photoCle} grande />
                ))}
            </li>
          ))}
        </ul>
        {photos.length > 0 && <p className="text-petit text-texte-doux">{t("photoAide")}</p>}
      </Carte>

      <SectionPause clientId={utilisateur.id} restaurants={restaurants} />

      <Carte grande as="section" className="flex flex-col gap-2">
        <h2 className="text-sous-titre">{t("telephones")}</h2>
        {appareils.length === 0 ? (
          <p className="text-texte-doux">{t("aucunTelephone")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-ligne">
            {appareils.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                <Smartphone aria-hidden size={22} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{a.libelle}</span>
                  <span className="block text-petit text-texte-doux">{t("vuLe", { date: formaterDate(a.derniereActiviteLe) })}</span>
                </span>
                {a.id === actuelId && <Badge>{t("celuiCi")}</Badge>}
              </li>
            ))}
          </ul>
        )}
        <p className="text-petit text-texte-doux">{t("perdu")}</p>
      </Carte>

      <Notifications espace="client" actions={ACTIONS_PUSH} permanente />
      <Installation permanente />

      <details>
        <summary className="btn btn-ghost w-full list-none">{t("deconnexion")}</summary>
        <Carte ton="attenue" className="mt-2 flex flex-col items-start gap-3">
          <p>{t("deconnexionAide")}</p>
          <BoutonDeconnexion label={t("deconnexionConfirmer")} className="btn btn-primary" />
        </Carte>
      </details>
    </div>
  );
}

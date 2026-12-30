import type { Metadata } from "next";
import { Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { exigerClient } from "@/lib/auth/espaces";
import { formaterDate } from "@/lib/format";
import { lireAppareils } from "@/lib/qr/appareil";
import { formaterTelephone } from "@/lib/telephone";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { Installation } from "@/components/pwa/installation";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { Pastille } from "@/components/ui/pastille";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("profil") };
}

/** Profil du client : numéros (F-14), restaurants, téléphones connectés (F-55). */
export default async function ProfilPage() {
  const { utilisateur, restaurants } = await exigerClient();
  const t = await getTranslations("profilClient");
  const { appareils, actuelId } = await lireAppareils(utilisateur.id);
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
            <li key={r.id} className="py-2">
              <p className="font-semibold">{r.nom}</p>
              {r.adresse && <p className="text-petit text-texte-doux">{r.adresse}</p>}
            </li>
          ))}
        </ul>
      </Carte>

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

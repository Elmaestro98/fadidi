import type { Restaurant } from "@prisma/client";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { lirePausesClient } from "@/lib/abonnements/demandes-pause";
import { aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterJour } from "@/lib/format";
import { Carte } from "@/components/ui/carte";
import { DemanderPause } from "./demander-pause";

/** Pause du client (F-10) : une seule section, avec une ligne par restaurant où il a un abonnement en cours. */
export async function SectionPause({ clientId, restaurants }: { clientId: string; restaurants: Restaurant[] }) {
  const situations = await lirePausesClient(clientId, restaurants.map((r) => r.id));
  const lignes = restaurants.flatMap((r) => {
    const situation = situations.get(r.id);
    return situation ? [{ id: r.id, nom: r.nom, ...situation }] : [];
  });
  if (lignes.length === 0) return null;
  const t = await getTranslations("demandePause");
  const { pause, demandePause, ui } = await getMessages();
  const auj = aujourdhui();

  return (
    <Carte grande as="section" className="flex flex-col gap-3">
      <div>
        <h2 className="text-sous-titre">{t("titre")}</h2>
        <p className="text-petit text-texte-doux">{t("aide")}</p>
      </div>
      <NextIntlClientProvider messages={{ pause, demandePause, ui }}>
        <ul className="flex flex-col divide-y divide-ligne">
          {lignes.map(({ id, nom, prevue, possible, demande }) => (
            <li key={id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              {lignes.length > 1 && <p className="font-titre font-semibold break-words">{nom}</p>}
              {prevue && (
                <p className="font-semibold">
                  {t(prevue.dateDebut <= auj ? "enCours" : "prevue", { debut: formaterJour(prevue.dateDebut), fin: formaterJour(prevue.dateFin), restaurant: nom })}
                </p>
              )}
              {possible && (
                <DemanderPause
                  restaurantId={id}
                  aujourdhui={ecrireJour(auj)}
                  restaurant={nom}
                  demande={demande ? { debut: formaterJour(demande.dateDebut), fin: formaterJour(demande.dateFin), refusee: demande.refusee } : null}
                />
              )}
            </li>
          ))}
        </ul>
      </NextIntlClientProvider>
    </Carte>
  );
}

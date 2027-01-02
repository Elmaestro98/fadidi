import { CircleCheck, Clock, Info, Moon, Sun } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Restaurant } from "@prisma/client";
import { ajouterJours, aujourdhui, memeJour } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterJourBref } from "@/lib/format";
import { limitePassee, lireLimites, refusChoix } from "@/lib/menu/choix";
import { lireSituation } from "@/lib/menu/choix-service";
import { lireMenusClient, type MenuLu } from "@/lib/menu/service";
import { JOURS_AVANCE } from "@/lib/menu/validation";
import { dansPeriode } from "@/lib/ramadan/regles";
import { lirePeriodeOuverte } from "@/lib/ramadan/service";
import { Badge } from "@/components/ui/badge";
import { CartePlat } from "@/components/ui/carte-plat";
import { Onglets } from "@/components/ui/onglets";
import { annulerPlat, choisirPlat } from "./actions";
import { BoutonChoix } from "./bouton-choix";

const ICONES = { MIDI: Sun, SOIR: Moon } as const;

/**
 * Menu du jour et menus déjà prêts pour la suite (F-49), avec le choix du plat selon l'abonnement : un onglet
 * par jour, de grandes photos à faire glisser. N'affiche rien si le restaurant n'a pas publié de menu.
 */
export async function MenuClient({ clientId, restaurant }: { clientId: string; restaurant: Restaurant }) {
  const auj = aujourdhui();
  const menus = await lireMenusClient(restaurant.id, auj, ajouterJours(auj, JOURS_AVANCE));
  if (menus.length === 0) return null;
  const t = await getTranslations("menuClient");
  const [situation, ramadan] = await Promise.all([lireSituation(clientId, restaurant.id), lirePeriodeOuverte(restaurant.id)]);
  const limites = lireLimites(restaurant.limitesChoix);
  const maintenant = new Date();

  const parJour = [...Map.groupBy(menus, (m) => m.jour.getTime())].map(([temps, duJour]) => ({ jour: new Date(temps), menus: duJour }));
  const nommer = (jour: Date) => (memeJour(jour, auj) ? t("aujourdhui") : memeJour(jour, ajouterJours(auj, 1)) ? t("demain") : formaterJourBref(jour));
  const choixDe = (m: MenuLu) => situation.choix.find((c) => c.menuId === m.id)?.platDuMenuId;

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div>
        <h2 className="text-titre">{t("titre")}</h2>
        <p className="text-petit text-texte-doux">{t(memeJour(parJour[0].jour, auj) ? "sansEngagement" : "pasEncore")}</p>
      </div>
      <Onglets
        label={t("jours")}
        onglets={parJour.map(({ jour, menus }) => ({ cle: ecrireJour(jour), texte: nommer(jour), marque: menus.some(choixDe) ? t("votreChoix") : undefined }))}
      >
        {parJour.map(({ jour, menus }) => (
          <div key={ecrireJour(jour)} className="flex min-w-0 flex-col gap-8">
            {menus.map(service)}
          </div>
        ))}
      </Onglets>
    </section>
  );

  function service(m: MenuLu) {
    const Icone = ICONES[m.creneau];
    // Pendant le Ramadan, le « repas » se prend à midi ou le soir : l'appeler « Midi » tromperait celui qui jeûne.
    const nomService = t(`${dansPeriode(ramadan, m.jour) ? "creneauxRamadan" : "creneaux"}.${m.creneau}`);
    const choisi = choixDe(m);
    const refus = refusChoix(m, situation, limites, maintenant);
    const heure = limites[m.creneau];
    const annulable = !limitePassee(m.jour, m.creneau, limites, maintenant) && refus !== "dejaServi";
    const raison = refus === null ? null : refus === "tropTard" ? t(choisi ? "fermesAvecChoix" : "fermes", { heure }) : t(`refus.${refus}`);
    const transmis = refus === "tropTard" && choisi !== undefined;
    const IconeRaison = transmis ? CircleCheck : refus === "tropTard" ? Clock : Info;
    const seul = m.plats.length === 1;
    // Les plats épuisés passent à la fin, sauf celui que ce client a choisi.
    const plats = [...m.plats].sort((a, b) => Number(a.epuise && a.id !== choisi) - Number(b.epuise && b.id !== choisi));
    return (
      <div key={m.id} className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sous-titre">
            <Icone aria-hidden size={22} />
            {nomService}
          </h3>
          {refus === null && <Badge icone={<Clock aria-hidden size={14} />}>{t(memeJour(m.jour, auj) ? "avant" : "avantLeJour", { heure })}</Badge>}
        </div>
        {/* Pas de bouton « Choisir » : la raison doit se voir. */}
        {raison && (
          <p className="flex items-start gap-2.5 rounded-box bg-base-200 p-3.5 font-semibold">
            <IconeRaison aria-hidden size={20} className="mt-0.5 shrink-0" />
            {raison}
          </p>
        )}
        {/* La carte suivante dépasse du bord : on voit qu'il faut faire glisser. */}
        <ul
          aria-label={nomService}
          tabIndex={seul ? undefined : 0}
          className={seul ? "" : "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none]"}
        >
          {plats.map(({ id, epuise, plat }) => {
            const estChoisi = id === choisi;
            // Un plat choisi avant d'être épuisé reste promis à ce client.
            const barre = epuise && !estChoisi;
            return (
              <li key={id} className={seul ? "flex" : "flex w-4/5 shrink-0 snap-start"}>
                <CartePlat
                  plat={plat}
                  grande
                  epuise={barre}
                  className={`border-3 bg-surface ${estChoisi ? "border-primary" : "border-transparent"}`}
                  badges={
                    (estChoisi || epuise) && (
                      <Badge ton={estChoisi ? "ambre" : "neutre"} icone={estChoisi && <CircleCheck aria-hidden size={14} />}>
                        {t(estChoisi ? "votreChoix" : "epuise")}
                      </Badge>
                    )
                  }
                >
                  {estChoisi
                    ? annulable && <BoutonChoix discret action={annulerPlat.bind(null, m.id)} label={t("annuler")} labelComplet={t("annulerPlat", { nom: plat.nom })} sansReseau={t("sansReseau")} />
                    : refus === null && !epuise && <BoutonChoix action={choisirPlat.bind(null, id)} label={t(choisi ? "changer" : "choisir")} labelComplet={t("choisirPlat", { nom: plat.nom })} sansReseau={t("sansReseau")} />}
                </CartePlat>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }
}

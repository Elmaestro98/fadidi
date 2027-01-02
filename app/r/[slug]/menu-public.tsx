import { Moon, Sun } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ajouterJours, aujourdhui, memeJour } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterJourBref } from "@/lib/format";
import type { lireVitrine } from "@/lib/public/restaurant";
import { dansPeriode } from "@/lib/ramadan/regles";
import { Badge } from "@/components/ui/badge";
import { CartePlat } from "@/components/ui/carte-plat";
import { Onglets } from "@/components/ui/onglets";

const ICONES = { MIDI: Sun, SOIR: Moon } as const;
type Vitrine = Awaited<ReturnType<typeof lireVitrine>>;

/** Menus publiés, un onglet par jour, avec les photos à faire glisser. */
export async function MenuPublic({ menus, periode }: Pick<Vitrine, "menus" | "periode">) {
  const t = await getTranslations("pagePublique");
  const auj = aujourdhui();
  const parJour = [...Map.groupBy(menus, (m) => m.jour.getTime())].map(([temps, duJour]) => ({ jour: new Date(temps), duJour }));
  const nommer = (jour: Date) => (memeJour(jour, auj) ? t("aujourdhui") : memeJour(jour, ajouterJours(auj, 1)) ? t("demain") : formaterJourBref(jour));

  return (
    <section id="menu" className="flex min-w-0 scroll-mt-20 flex-col gap-5">
      <div>
        <h2 className="text-titre">{t("menu")}</h2>
        <p className="text-texte-doux">{memeJour(parJour[0].jour, auj) ? t("menuAide") : t("menuBientot", { jour: nommer(parJour[0].jour) })}</p>
      </div>
      <Onglets label={t("jourDuMenu")} onglets={parJour.map(({ jour }) => ({ cle: ecrireJour(jour), texte: nommer(jour) }))}>
        {parJour.map(({ jour, duJour }) => (
          <div key={ecrireJour(jour)} className="flex min-w-0 flex-col gap-8">
            {duJour.map((m) => {
              const Icone = ICONES[m.creneau];
              const nom = t(`${dansPeriode(periode, jour) ? "creneauxRamadan" : "creneaux"}.${m.creneau}`);
              const seul = m.plats.length === 1;
              return (
                <div key={m.id} className="flex min-w-0 flex-col gap-3">
                  <h3 className="flex items-center gap-2 text-sous-titre">
                    <Icone aria-hidden size={22} />
                    {nom}
                  </h3>
                  {/* La carte suivante dépasse du bord : on voit qu'il faut faire glisser. */}
                  <ul
                    aria-label={nom}
                    tabIndex={seul ? undefined : 0}
                    className={seul ? "max-w-md" : "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none]"}
                  >
                    {[...m.plats]
                      .sort((a, b) => Number(a.epuise) - Number(b.epuise))
                      .map(({ id, epuise, plat }) => (
                        <li key={id} className={seul ? "flex" : "flex w-4/5 max-w-80 shrink-0 snap-start"}>
                          <CartePlat plat={plat} grande epuise={epuise} badges={epuise && <Badge>{t("epuise")}</Badge>} />
                        </li>
                      ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ))}
      </Onglets>
    </section>
  );
}

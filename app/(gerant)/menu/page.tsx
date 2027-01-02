import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Images, Moon, Sun } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { ajouterJours, aujourdhui, memeJour } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { formaterJourBref, formaterJourSemaine, formaterMoment } from "@/lib/format";
import { limitePassee, lireLimites } from "@/lib/menu/choix";
import { estFerme, lireFermeturesMenu, lireMenus, lirePlats, lirePlatsPrecedents, trouverMenu } from "@/lib/menu/service";
import { JOURS_GARDES, lireVisuels } from "@/lib/menu/visuels";
import { estServi, JOURS_AVANCE, lireJourMenu } from "@/lib/menu/validation";
import { clePublique } from "@/lib/notifications/envoi";
import { photosActives } from "@/lib/photos/stockage";
import { getEnv } from "@/lib/env";
import { lienLisible, lienPublic } from "@/lib/public/regles";
import { dessinerQr } from "@/lib/qr/image";
import { dansPeriode } from "@/lib/ramadan/regles";
import { lirePeriodeOuverte } from "@/lib/ramadan/service";
import { COULEURS_PROPOSEES, CRENEAUX, lireCouleurs, lireHoraires } from "@/lib/restaurant/profil";
import { lireVersion } from "@/lib/stats/direct";
import { Carte } from "@/components/ui/carte";
import { Message } from "@/components/ui/message";
import { TitreSection } from "@/components/ui/titre-section";
import { Actualiser } from "../dashboard/actualiser";
import { FormulaireLimites } from "./formulaire-limites";
import { ImagesGardees } from "./images-gardees";
import { MesPlats } from "./mes-plats";
import { ServiceMenu } from "./service-menu";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("menu") };
}

const ICONES = { MIDI: Sun, SOIR: Moon } as const;
/** Valeurs de ?view= : les menus de la semaine, les plats du restaurant, les images déjà partagées, l'heure limite. */
const VUES = ["week", "dishes", "images", "deadline"] as const;

type Parametres = { day?: string | string[]; view?: string | string[] };

/** Menu du jour et plats du restaurant (F-49) : aujourd'hui et les 7 jours suivants. */
export default async function MenuPage({ searchParams }: { searchParams: Promise<Parametres> }) {
  const { restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("menu");
  const tPages = await getTranslations("pages");

  const auj = aujourdhui();
  const { day, view } = await searchParams;
  const vue = VUES.find((v) => v === view) ?? "week";
  const jour = lireJourMenu(day, auj) ?? auj;
  const jours = Array.from({ length: JOURS_AVANCE + 1 }, (_, i) => ajouterJours(auj, i));
  const fin = jours[JOURS_AVANCE];
  // Avant les chiffres : un choix fait pendant leur lecture provoquera une nouvelle mise à jour.
  const version = await lireVersion(restaurant.clerkOrgId);
  const [plats, menus, fermetures, ramadan, ...precedents] = await Promise.all([
    lirePlats(restaurant.id),
    lireMenus(restaurant.id, auj, fin),
    lireFermeturesMenu(restaurant.id, auj, fin),
    lirePeriodeOuverte(restaurant.id),
    ...CRENEAUX.map((c) => lirePlatsPrecedents(restaurant.id, jour, c)),
  ]);
  const visuels = vue === "images" ? await lireVisuels(restaurant.id) : [];
  const horaires = lireHoraires(restaurant.horaires);
  const photos = photosActives();
  const limites = lireLimites(restaurant.limitesChoix);
  const maintenant = new Date();
  const nomDuJour = (j: Date) => (memeJour(j, auj) ? t("aujourdhui") : memeJour(j, jours[1]) ? t("demain") : formaterJourBref(j));

  const nomDuService = (j: Date, c: (typeof CRENEAUX)[number]) => t(`${dansPeriode(ramadan, j) ? "creneauxRamadan" : "creneaux"}.${c}`);

  const couleurs = lireCouleurs(restaurant.couleurs) ?? COULEURS_PROPOSEES;
  const lien = lienPublic(getEnv().APP_URL, restaurant.slug, true);
  /** QR code et lien de l'image, si la page du restaurant est en ligne. */
  const invitation = restaurant.pagePublique ? { lien, lisible: lienLisible(lien), qr: dessinerQr(lien) } : null;
  /** Service et heures écrits sur l'image à partager. */
  const serviceAffiche = (c: (typeof CRENEAUX)[number]) => {
    const service = nomDuService(jour, c);
    if (ramadan && dansPeriode(ramadan, jour)) {
      if (c === "MIDI" && ramadan.horaires.MIDI) return t("affiche.midiOuSoir", { service });
      return t("affiche.heures", { service, ...ramadan.horaires.SOIR });
    }
    const heures = horaires?.[c];
    return heures ? t("affiche.heures", { service, debut: heures.debut, fin: heures.fin }) : service;
  };

  /** Où en est chaque service des 8 jours : pour la bande des jours et pour la copie. */
  const semaine = jours.flatMap((j) =>
    CRENEAUX.map((creneau) => {
      const ouvert = estServi(horaires, creneau, j) && !estFerme(fermetures, j, creneau);
      const n = trouverMenu(menus, j, creneau)?.plats.length ?? 0;
      return { date: j, jour: ecrireJour(j), nomJour: nomDuJour(j), creneau, nomService: nomDuService(j, creneau), n, etat: !ouvert ? ("ferme" as const) : n > 0 ? ("pret" as const) : ("vide" as const) };
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <Actualiser version={version} jour={ecrireJour(auj)} />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-titre">{tPages("menu")}</h1>
          <p className="text-texte-doux">{t("sousTitre")}</p>
        </div>
        <nav aria-label={t("vues.label")} className="flex flex-wrap gap-2">
          {VUES.filter((v) => v !== "images" || photos).map((v) => (
            <Link
              key={v}
              href={v === "week" ? "/menu" : `/menu?view=${v}`}
              aria-current={v === vue ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-field px-4 font-titre font-semibold ${v === vue ? "bg-primary text-primary-content" : "bg-base-200"}`}
            >
              {t(`vues.${v}`, { n: plats.length })}
            </Link>
          ))}
        </nav>
      </header>

      {vue === "dishes" && <MesPlats plats={plats} photosActives={photos} />}

      {vue === "images" && (
        <Carte grande as="section" className="flex flex-col gap-4">
          <TitreSection icone={<Images size={20} />} titre={t("images.titre")} aide={t("images.aide", { n: JOURS_GARDES })} />
          <ImagesGardees
            images={visuels.map((v) => ({
              id: v.id,
              cle: v.imageCle,
              format: v.format,
              legende: v.legende,
              titre: t("images.service", { jour: formaterJourSemaine(v.jour), service: nomDuService(v.jour, v.creneau) }),
              quand: t("images.partagee", { quand: formaterMoment(v.creeLe) }),
              ancienne: v.jour < auj,
              fichier: `menu-${ecrireJour(v.jour)}-${v.creneau.toLowerCase()}.jpg`,
            }))}
          />
        </Carte>
      )}

      {vue === "deadline" && (
        <Carte grande as="section" className="flex max-w-xl flex-col gap-4">
          <TitreSection icone={<Clock size={20} />} titre={t("limites.titre")} aide={t("limites.aide")} />
          <FormulaireLimites limites={limites} />
        </Carte>
      )}

      {vue === "week" && (
        <>
          <nav aria-label={t("choisirJour")} className="flex gap-2 overflow-x-auto p-1">
            {jours.map((j) => {
              const choisi = memeJour(j, jour);
              return (
                <Link
                  key={j.getTime()}
                  href={`/menu?day=${ecrireJour(j)}`}
                  scroll={false}
                  aria-current={choisi ? "date" : undefined}
                  className={`flex min-w-32 flex-1 flex-col gap-2 rounded-box p-3 transition-colors ${choisi ? "bg-primary text-primary-content" : "bg-surface hover:bg-base-200"}`}
                >
                  <span className="font-titre font-semibold whitespace-nowrap first-letter:uppercase">{nomDuJour(j)}</span>
                  <span className="flex flex-col gap-1 text-petit">
                    {semaine
                      .filter((s) => memeJour(s.date, j))
                      .map((s) => {
                        const Icone = ICONES[s.creneau];
                        return (
                          <span key={s.creneau} className="flex items-center gap-2 whitespace-nowrap">
                            <Icone aria-hidden size={16} />
                            <span className="sr-only">{s.nomService}</span>
                            <span className={s.etat === "pret" ? "font-semibold" : undefined}>{t(`etats.${s.etat}`, { n: s.n })}</span>
                          </span>
                        );
                      })}
                  </span>
                </Link>
              );
            })}
          </nav>

          <h2 className="text-sous-titre first-letter:uppercase">{formaterJourSemaine(jour)}</h2>
          {dansPeriode(ramadan, jour) && <Message titre={t("ramadan.titre")}>{t("ramadan.aide")}</Message>}
          <div className="grid items-start gap-5 xl:grid-cols-2">
            {CRENEAUX.map((creneau, i) => {
              const ferme = estFerme(fermetures, jour, creneau);
              const menu = trouverMenu(menus, jour, creneau);
              const auMenu = (menu?.plats ?? []).map((p) => ({ id: p.id, platId: p.plat.id, epuise: p.epuise, choix: p._count.choix }));
              const Icone = ICONES[creneau];
              return (
                <Carte key={creneau} grande as="section" className="flex min-w-0 flex-col gap-4">
                  <TitreSection
                    icone={<Icone size={20} />}
                    titre={nomDuService(jour, creneau)}
                    aide={auMenu.length > 0 ? t("service.total", { n: auMenu.reduce((n, p) => n + p.choix, 0), heure: limites[creneau] }) : undefined}
                  />
                  {auMenu.length > 0 && !ferme && limitePassee(jour, creneau, limites, maintenant) && <Message>{t("service.choixFermes", { heure: limites[creneau] })}</Message>}
                  {ferme || !estServi(horaires, creneau, jour) ? (
                    <p className="text-texte-doux">{t(ferme ? "service.ferme" : "service.nonServi")}</p>
                  ) : (
                    <ServiceMenu
                      key={ecrireJour(jour)}
                      jour={ecrireJour(jour)}
                      creneau={creneau}
                      titre={t("service.titre", { service: nomDuService(jour, creneau), jour: formaterJourSemaine(jour) })}
                      plats={plats}
                      auMenu={auMenu}
                      precedents={precedents[i]}
                      estAujourdhui={memeJour(jour, auj)}
                      photosActives={photos}
                      annonce={jour <= jours[1] && clePublique() !== null ? { faiteLe: menu?.annonceLe ? formaterMoment(menu.annonceLe) : null } : null}
                      affiche={{ restaurant: restaurant.nom, logoCle: restaurant.logoUrl, adresse: restaurant.adresse, couleurs, invitation, conserver: photos ? { jour: ecrireJour(jour), creneau } : null, jour: formaterJourSemaine(jour), service: serviceAffiche(creneau), fichier: `menu-${ecrireJour(jour)}-${creneau.toLowerCase()}` }}
                      cibles={semaine.map(({ jour: j, nomJour, creneau: c, nomService, etat }) => ({ jour: j, nomJour, creneau: c, nomService, etat }))}
                    />
                  )}
                </Carte>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

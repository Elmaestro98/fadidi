import { ChartColumn } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Ambiance, type NomAmbiance } from "@/components/ui/ambiance";
import { Badge } from "@/components/ui/badge";
import { CarteChiffre } from "@/components/ui/carte-chiffre";
import { Anneau, Barres, CourbeJours } from "@/components/ui/graphiques";
import { ChiffreAnime } from "@/components/ui/chiffre-anime";
import { TitreSection } from "@/components/ui/titre-section";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { Champ } from "@/components/ui/champ";
import { ZoneTexte } from "@/components/ui/zone-texte";
import { CompteurRepas } from "@/components/ui/compteur-repas";
import { ExempleFenetre } from "@/components/ui/fenetre";
import { JetonsRepas } from "@/components/ui/jetons-repas";
import { LogoRestaurant } from "@/components/ui/logo-restaurant";
import { Message } from "@/components/ui/message";
import { Pastille } from "@/components/ui/pastille";
import { Onglets } from "@/components/ui/onglets";
import { CartePlat } from "@/components/ui/carte-plat";
import { PhotoPlat } from "@/components/ui/photo-plat";
import { ResultatScan } from "@/components/ui/resultat-scan";
import { Selection } from "@/components/ui/selection";
import { formaterDate, formaterFcfa, formaterNombre } from "@/lib/format";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const AMBIANCES: NomAmbiance[] = ["claire", "marque", "nuit"];

// Pastilles de la palette : classes du thème uniquement, pour voir chaque rôle dans chaque ambiance.
const COULEURS = [
  { cle: "fond", classes: "bg-base-100 border border-ligne" },
  { cle: "surface", classes: "bg-surface" },
  { cle: "texte", classes: "bg-base-content" },
  { cle: "texteDoux", classes: "bg-texte-doux" },
  { cle: "principal", classes: "bg-primary" },
  { cle: "ambre", classes: "bg-accent" },
  { cle: "succes", classes: "bg-success" },
  { cle: "erreur", classes: "bg-error" },
] as const;

/**
 * Catalogue du design system (développement seulement) : tous les composants de components/ui,
 * dans les trois ambiances. À ouvrir avant de créer un écran, et après toute retouche du thème.
 */
export default async function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const t = await getTranslations("catalogue");
  const exemple = new Date(Date.UTC(2027, 0, 3));

  return (
    <main className="flex flex-col gap-6 p-4 bureau:p-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-titre">{t("titre")}</h1>
        <p className="text-texte-doux">{t("intro")}</p>
      </header>

      <div className="grid gap-4 bureau:grid-cols-3">
        {AMBIANCES.map((nom) => (
          <Ambiance key={nom} nom={nom} as="section" className="flex flex-col gap-6 rounded-bloc p-5">
            <h2 className="text-sous-titre">{t(`ambiances.${nom}`)}</h2>

            <Section titre={t("sections.couleurs")}>
              <ul className="grid grid-cols-4 gap-2">
                {COULEURS.map(({ cle, classes }) => (
                  <li key={cle} className="flex flex-col gap-1">
                    <span className={`h-10 rounded-field ${classes}`} />
                    <span className="text-mini">{t(`couleurs.${cle}`)}</span>
                  </li>
                ))}
              </ul>
            </Section>

            <Section titre={t("sections.texte")}>
              <p className="text-mini">{t("texte.mini")}</p>
              <p className="text-petit">{t("texte.petit")}</p>
              <p className="text-corps">{t("texte.corps")}</p>
              <p className="font-titre text-sous-titre font-semibold">{t("texte.sousTitre")}</p>
              <p className="font-titre text-titre font-semibold">{t("texte.titre")}</p>
              <p className="flex items-baseline gap-4 font-titre font-semibold">
                <span className="text-chiffre">{t("texte.chiffre")}</span>
                <span className="text-geant">{t("texte.geant")}</span>
              </p>
            </Section>

            <Section titre={t("sections.boutons")}>
              <div className="flex flex-wrap gap-2">
                <Bouton>{t("boutons.principal")}</Bouton>
                <Bouton variante="secondaire">{t("boutons.secondaire")}</Bouton>
                <Bouton variante="discret">{t("boutons.discret")}</Bouton>
                <Bouton variante="danger">{t("boutons.danger")}</Bouton>
                <Bouton chargement>{t("boutons.chargement")}</Bouton>
                <Bouton disabled>{t("boutons.desactive")}</Bouton>
              </div>
              <Bouton taille="grand" pleineLargeur>
                {t("boutons.grand")}
              </Bouton>
            </Section>

            <Section titre={t("sections.champs")}>
              <ZoneTexte nom={`note-${nom}`} label={t("champs.note")} rows={2} />
              <Champ nom={`nom-${nom}`} label={t("champs.nom")} aide={t("champs.nomAide")} autoComplete="off" />
              <Champ
                nom={`telephone-${nom}`}
                label={t("champs.telephone")}
                type="tel"
                defaultValue="69 123 45 67"
                erreur={t("champs.telephoneErreur")}
              />
              <Selection nom={`motif-${nom}`} label={t("champs.motif")} options={[{ valeur: "travaux", texte: t("champs.motifExemple") }]} />
            </Section>

            <Section titre={t("sections.cartes")}>
              <Carte>
                <p className="font-semibold">{t("cartes.surface")}</p>
                <p className="text-petit text-texte-doux">{t("cartes.surfaceTexte")}</p>
              </Carte>
              <Carte ton="attenue">
                <p className="font-semibold">{t("cartes.attenue")}</p>
                <p className="text-petit text-texte-doux">{t("cartes.attenueTexte")}</p>
              </Carte>
              <Carte ton="marque" grande>
                <p className="mb-3 font-titre text-sous-titre font-semibold">{t("cartes.marque")}</p>
                <CompteurRepas restants={11} total={20} />
              </Carte>
            </Section>

            <Section titre={t("sections.badges")}>
              <div className="flex flex-wrap gap-2">
                <Badge>{t("badges.neutre")}</Badge>
                <Badge ton="ambre">{t("badges.ambre")}</Badge>
                <Badge ton="succes">{t("badges.succes")}</Badge>
                <Badge ton="erreur">{t("badges.erreur")}</Badge>
              </div>
            </Section>

            <Section titre={t("sections.pastilles")}>
              <div className="flex flex-wrap items-center gap-2">
                <Pastille nom={t("pastilles.exemple")} />
                <Pastille nom={t("pastilles.exemple")} ton="ambre" />
                <Pastille nom={t("pastilles.exemple")} ton="ambre" grande />
                <Pastille nom={t("pastilles.exemple")} geante />
                <LogoRestaurant logo={null} taille="petite" />
                <LogoRestaurant logo={null} />
                <LogoRestaurant logo={null} taille="grande" />
              </div>
            </Section>

            <Section titre={t("sections.fenetre")}>
              <ExempleFenetre label={t("fenetre.exemple")} texte={t("fenetre.texte")} />
            </Section>

            <Section titre={t("sections.photos")}>
              <div className="flex items-start gap-3">
                <PhotoPlat photo={null} />
                <div className="w-44">
                  <PhotoPlat photo={null} forme="carte" />
                </div>
              </div>
              <PhotoPlat photo={null} forme="affiche" />
              <div className="grid grid-cols-2 gap-3">
                <CartePlat plat={{ nom: t("plat.nom"), description: t("plat.description"), photoCle: null }} badges={<Badge ton="ambre">{t("plat.badge")}</Badge>} />
                <CartePlat plat={{ nom: t("plat.nom"), description: null, photoCle: null }} epuise badges={<Badge ton="erreur">{t("plat.epuise")}</Badge>} />
              </div>
            </Section>

            <Section titre={t("sections.onglets")}>
              <Onglets
                label={t("sections.onglets")}
                onglets={[
                  { cle: "a", texte: t("onglets.a"), marque: t("onglets.marque") },
                  { cle: "b", texte: t("onglets.b") },
                ]}
              >
                {[<p key="a">{t("onglets.contenuA")}</p>, <p key="b">{t("onglets.contenuB")}</p>]}
              </Onglets>
            </Section>

            <Section titre={t("sections.compteur")}>
              <CompteurRepas restants={3} total={20} taille="geant" />
              <JetonsRepas restants={3} total={20} />
              <TitreSection icone={<ChartColumn aria-hidden size={20} />} titre={t("section.titre")} aide={t("section.aide")} />
              <p className="font-titre text-titre font-semibold">
                <ChiffreAnime valeur={1240} />
              </p>
              <CarteChiffre icone={<ChartColumn aria-hidden size={20} />} libelle={t("section.titre")} valeur={46} detail={t("section.aide")} courbe={[6, 9, 4, 8, 7, 11]} />
              <div aria-hidden className="h-40">
                <CourbeJours moyenne={7} points={[6, 9, 4, 0, 8, 7, 5].map((n, i) => ({ cle: String(i), court: String(i + 1), titre: t("barres.jour", { n: i + 1 }), detail: String(n), valeur: n }))} />
              </div>
              <div aria-hidden className="h-40">
                <Barres points={[6, 9, 4].map((n, i) => ({ libelle: t("barres.jour", { n: i + 1 }), principal: n, repere: 7 - i }))} noms={{ principal: "A", repere: "B" }} />
              </div>
              <div aria-hidden className="size-32">
                <Anneau
                  parts={[
                    { cle: "a", nom: "A", detail: "60", valeur: 60, fill: "var(--color-base-content)" },
                    { cle: "b", nom: "B", detail: "40", valeur: 40, fill: "var(--color-accent)" },
                  ]}
                />
              </div>
            </Section>

            <Section titre={t("sections.messages")}>
              <Message>{t("messages.info")}</Message>
              <Message ton="succes" titre={t("messages.succesTitre")}>
                {t("messages.succes")}
              </Message>
              <Message ton="erreur" titre={t("messages.erreurTitre")}>
                {t("messages.erreur")}
              </Message>
            </Section>

            {nom === "nuit" && (
              <Section titre={t("sections.scan")}>
                <ResultatScan statut="accepte" detail={t("scan.client")} complement={t("scan.complement")} vibrer={false} />
                <ResultatScan statut="refuse" detail={t("scan.motif")} complement={t("scan.motifComplement")} vibrer={false} />
                <ResultatScan statut="attente" detail={t("scan.attente")} complement={t("scan.attenteComplement")} vibrer={false} />
              </Section>
            )}

            <Section titre={t("sections.formats")}>
              <dl className="grid grid-cols-2 gap-1 text-corps">
                <dt className="text-texte-doux">{t("formats.montant")}</dt>
                <dd className="font-semibold tabular-nums">{formaterFcfa(25000)}</dd>
                <dt className="text-texte-doux">{t("formats.nombre")}</dt>
                <dd className="font-semibold tabular-nums">{formaterNombre(1234)}</dd>
                <dt className="text-texte-doux">{t("formats.date")}</dt>
                <dd className="font-semibold">{formaterDate(exemple)}</dd>
              </dl>
            </Section>
          </Ambiance>
        ))}
      </div>
    </main>
  );
}

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-mini font-sans font-semibold tracking-wider uppercase opacity-70">{titre}</h3>
      {children}
    </section>
  );
}

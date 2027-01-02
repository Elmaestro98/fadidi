import Image from "next/image";
import { Clock, MapPin, MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { lienCarte } from "@/lib/public/regles";
import { Logo } from "@/components/logo";
import { Ambiance } from "@/components/ui/ambiance";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { LogoRestaurant } from "@/components/ui/logo-restaurant";
import { Partager } from "./partager";

type Props = {
  nom: string;
  logo: string | null;
  adresse: string | null;
  lien: string;
  /** Plat du prochain menu, en grand. Null : l'en-tête reste sobre, sans photo. */
  photo: { cle: string; nom: string } | null;
  ouverture: { ouvert: boolean; texte: string };
  /** « Dès 15 000 FCFA » ; null sans formule en vente. */
  prix: string | null;
  contact: string | null;
};

/** Haut de la page publique : qui, ouvert ou non, à partir de combien, et comment écrire. */
export async function Entete({ nom, logo, adresse, lien, photo, ouverture, prix, contact }: Props) {
  const t = await getTranslations("pagePublique");
  return (
    <Ambiance nom="marque" as="section" className="rounded-b-bloc">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-5 pt-5 pb-8 bureau:pb-12">
        <div className="flex items-center justify-between gap-3">
          <Logo variante="creme" largeur={84} priority />
          <Partager titre={nom} lien={lien} textes={{ partager: t("partager"), copie: t("lienCopie"), impossible: t("partageImpossible") }} />
        </div>
        <div className={`grid items-center gap-7 ${photo ? "bureau:grid-cols-2" : ""}`}>
          {/* Première dans la page : sur téléphone, la photo donne faim avant tout texte. */}
          {photo && (
            <figure className="relative aspect-4/3 overflow-hidden rounded-bloc bureau:order-last">
              <Image src={`/photos/${photo.cle}`} alt="" fill priority sizes="(min-width: 900px) 480px, 92vw" className="object-cover" />
              <figcaption className="absolute bottom-3 left-3 flex max-w-[90%]">
                <span className="truncate rounded-full bg-base-100 px-3.5 py-1.5 text-petit font-semibold text-base-content">{photo.nom}</span>
              </figcaption>
            </figure>
          )}
          <div className="flex min-w-0 flex-col items-start gap-4">
            <Badge ton={ouverture.ouvert ? "ambre" : "neutre"} icone={<Clock aria-hidden size={14} />}>
              {ouverture.texte}
            </Badge>
            {logo && <LogoRestaurant logo={logo} taille="grande" priority />}
            <h1 className="max-w-full text-chiffre break-words">{nom}</h1>
            <p className="max-w-xl text-sous-titre text-texte-doux">{t("accroche")}</p>
            {adresse && (
              <a href={lienCarte(`${nom}, ${adresse}`)} target="_blank" rel="noreferrer" className="flex min-h-11 max-w-full items-center gap-2 underline underline-offset-4">
                <MapPin aria-hidden size={20} className="shrink-0" />
                <span className="min-w-0 break-words">{adresse}</span>
              </a>
            )}
            <div className="flex w-full flex-wrap items-center gap-x-5 gap-y-3">
              {prix && (
                <Bouton href="#formules" taille="grand" className="w-full sm:w-auto">
                  {t("voirFormules")}
                </Bouton>
              )}
              {contact && (
                <Bouton href={contact} taille="grand" variante={prix ? "discret" : "principal"} className="w-full sm:w-auto">
                  <MessageCircle aria-hidden size={22} />
                  {t("ecrire")}
                </Bouton>
              )}
            </div>
            {prix && <p className="font-titre font-semibold text-accent">{prix}</p>}
          </div>
        </div>
      </div>
    </Ambiance>
  );
}

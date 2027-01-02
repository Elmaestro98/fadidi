"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Champ } from "@/components/ui/champ";
import { Message } from "@/components/ui/message";
import { PhotoPlat } from "@/components/ui/photo-plat";
import { preparerPhoto } from "@/lib/photos/preparer";
import { sauverPlat, type EtatPlat } from "./actions";

type Props = {
  plat?: { id: string; nom: string; description: string | null; photoCle: string | null };
  /** Faux tant que le stockage Cloudflare n'est pas réglé. */
  photosActives: boolean;
  /** Appelé une fois le plat enregistré, avec son identifiant et le message à montrer. */
  onEnregistre: (platId: string, message: string) => void;
};

/** Photo choisie mais pas encore envoyée ; « retiree » : l'ancienne doit partir ; null : rien ne change. */
type Choix = { fichier: Blob; apercu: string } | "retiree" | null;

/** Ajoute un plat (sans `plat`) ou corrige celui donné. */
export function FormulairePlat({ plat, photosActives, onEnregistre }: Props) {
  const t = useTranslations("menu.plats");
  const [choix, setChoix] = useState<Choix>(null);
  const [preparation, setPreparation] = useState<"aucune" | "enCours" | "echec">("aucune");
  const [etat, envoyer, enCours] = useActionState<EtatPlat, FormData>(async (avant, donnees) => {
    const resultat = await sauverPlat(plat?.id ?? null, avant, donnees);
    if (resultat?.ok && resultat.platId) onEnregistre(resultat.platId, resultat.message);
    return resultat;
  }, null);
  const prefixe = plat?.id ?? "nouveau";

  const apercu = choix !== null && choix !== "retiree" ? choix.apercu : null;
  useEffect(() => (apercu ? () => URL.revokeObjectURL(apercu) : undefined), [apercu]);
  const visible = apercu ?? (choix === "retiree" ? null : (plat?.photoCle ?? null));

  const choisir = async (fichier: File | undefined) => {
    if (!fichier) return;
    setPreparation("enCours");
    const photo = await preparerPhoto(fichier);
    setPreparation(photo ? "aucune" : "echec");
    if (photo) setChoix({ fichier: photo, apercu: URL.createObjectURL(photo) });
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        if (choix === "retiree") donnees.set("sansPhoto", "oui");
        else if (choix) donnees.set("photo", choix.fichier, "plat.jpg");
        startTransition(() => envoyer(donnees));
      }}
    >
      {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
      <Champ id={`${prefixe}-nom`} nom="nom" label={t("nom")} aide={plat ? undefined : t("nomAide")} defaultValue={plat?.nom} erreur={etat?.erreurs?.nom} maxLength={60} autoComplete="off" />
      <Champ id={`${prefixe}-description`} nom="description" label={t("description")} aide={plat ? undefined : t("descriptionAide")} defaultValue={plat?.description ?? ""} erreur={etat?.erreurs?.description} maxLength={120} autoComplete="off" />

      {photosActives ? (
        <div className="flex flex-col gap-2">
          {visible && <PhotoPlat photo={visible} forme="carte" />}
          <div className="flex flex-wrap gap-2">
            {/* Sans attribut « name » : seule la version réduite est envoyée. */}
            <label className="btn btn-ghost has-focus-visible:outline-3" aria-busy={preparation === "enCours"}>
              {preparation === "enCours" ? <span className="loading loading-spinner loading-sm" /> : <Camera aria-hidden size={20} />}
              {t(visible ? "changerPhoto" : "ajouterPhoto")}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={preparation === "enCours" || enCours}
                onChange={(e) => {
                  void choisir(e.target.files?.[0]);
                  // Vidé pour pouvoir choisir de nouveau la même photo.
                  e.target.value = "";
                }}
              />
            </label>
            {visible && (
              <Bouton variante="discret" onClick={() => setChoix(plat?.photoCle ? "retiree" : null)}>
                <Trash2 aria-hidden size={20} />
                {t("retirerPhoto")}
              </Bouton>
            )}
          </div>
          {preparation === "echec" && <Message ton="erreur">{t("photoIllisible")}</Message>}
          {choix !== null && <p className="text-petit text-texte-doux">{t("photoAEnregistrer")}</p>}
        </div>
      ) : (
        <p className="text-petit text-texte-doux">{t("photosInactives")}</p>
      )}

      <Bouton type="submit" chargement={enCours} disabled={preparation === "enCours"} className="self-start">
        {t(plat ? "enregistrer" : "ajouter")}
      </Bouton>
    </form>
  );
}

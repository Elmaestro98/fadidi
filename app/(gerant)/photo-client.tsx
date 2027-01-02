"use client";

import { useState, useTransition } from "react";
import { Camera, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bouton } from "@/components/ui/bouton";
import { Message } from "@/components/ui/message";
import { Pastille } from "@/components/ui/pastille";
import { preparerPhoto } from "@/lib/photos/preparer";
import { envoyerPhotoClient, retirerPhotoClient, type EtatConnexion } from "./subscribers/actions";

/** Le visage remplit l'écran du serveur sans peser : environ 50 Ko, pour s'afficher vite en 3G. */
const COTE_CLIENT = 480;

/** Prendre ou changer la photo du client, montrée au serveur à chaque scan. Envoyée dès qu'elle est choisie. */
export function PhotoClient({ clientId, nom, photo }: { clientId: string; nom: string; photo: string | null }) {
  const t = useTranslations("photoClient");
  const [etat, setEtat] = useState<EtatConnexion>(null);
  const [enCours, demarrer] = useTransition();

  const envoyer = (fichier: File | undefined) => {
    if (!fichier) return;
    demarrer(async () => {
      const preparee = await preparerPhoto(fichier, COTE_CLIENT);
      if (!preparee) return setEtat({ ok: false, message: t("illisible") });
      const donnees = new FormData();
      donnees.set("photo", preparee, "client.jpg");
      setEtat(await envoyerPhotoClient(clientId, donnees).catch(() => ({ ok: false, message: t("echec") })));
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Pastille nom={nom} photo={photo} geante />
        <p className="min-w-0 text-petit text-texte-doux">{t("aide")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="btn btn-ghost has-focus-visible:outline-3" aria-busy={enCours}>
          {enCours ? <span className="loading loading-spinner loading-sm" /> : <Camera aria-hidden size={20} />}
          {t(photo ? "changer" : "ajouter")}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={enCours}
            onChange={(e) => {
              envoyer(e.target.files?.[0]);
              // Vidé pour pouvoir choisir de nouveau la même photo.
              e.target.value = "";
            }}
          />
        </label>
        {photo && (
          <Bouton variante="discret" disabled={enCours} onClick={() => demarrer(async () => setEtat(await retirerPhotoClient(clientId).catch(() => ({ ok: false, message: t("echec") }))))}>
            <Trash2 aria-hidden size={20} />
            {t("retirer")}
          </Bouton>
        )}
      </div>
      {etat && <Message ton={etat.ok ? "succes" : "erreur"}>{etat.message}</Message>}
    </div>
  );
}

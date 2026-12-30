"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { garderCle, lireCle } from "@/lib/hors-ligne/cle-qr";
import { dessinerQr, type ImageQr } from "@/lib/qr/image";
import { DUREE_FENETRE_MS, fabriquerJeton, fenetreDe, importerGraine } from "@/lib/qr/jeton";
import { preparerQr } from "./actions";

type Textes = { image: string; preparation: string; nouveau: string; erreur: string; reessayer: string };
type Cle = { cle: CryptoKey; appareilId: string; decalage: number };

/** Le code est daté 2 secondes en retard : une heure à peine en avance sur le serveur serait refusée. */
const PRUDENCE_MS = 2000;
const TRAITS = 10;

/**
 * QR repas renouvelé toutes les 30 secondes (F-03). Une fois la graine reçue, tout se passe dans le
 * téléphone : les codes continuent de changer sans réseau, même si la page est fermée puis rouverte.
 */
export function QrRepas({ utilisateurId, restaurantId, textes }: { utilisateurId: string; restaurantId: string; textes: Textes }) {
  const [cle, setCle] = useState<Cle | null>(null);
  const [echec, setEchec] = useState(false);
  const [image, setImage] = useState<ImageQr | null>(null);
  const [reste, setReste] = useState(DUREE_FENETRE_MS / 1000);
  const demarre = useRef(false);

  const preparer = useCallback(async () => {
    setEchec(false);
    // La clé gardée affiche le QR tout de suite ; celle du serveur la remplace dès qu'elle arrive.
    const gardee = await lireCle(utilisateurId).catch(() => undefined);
    if (gardee) setCle(gardee);
    try {
      const depart = Date.now();
      const { appareilId, graine, maintenant } = await preparerQr();
      const arrivee = Date.now();
      // Beaucoup de téléphones ne sont pas à l'heure : on se cale sur l'heure du serveur.
      const decalage = maintenant - (depart + arrivee) / 2 - PRUDENCE_MS;
      const nouvelle = { cle: await importerGraine(graine), appareilId, decalage };
      setCle(nouvelle);
      await garderCle({ utilisateurId, ...nouvelle }).catch(() => {});
    } catch {
      if (!gardee) setEchec(true);
    }
  }, [utilisateurId]);

  useEffect(() => {
    // Un seul enregistrement d'appareil, même si React monte le composant deux fois en développement.
    if (demarre.current) return;
    demarre.current = true;
    void preparer();
  }, [preparer]);

  useEffect(() => {
    if (!cle) return;
    let actif = true;
    let affichee = -1;
    const battre = () => {
      const instant = Date.now() + cle.decalage;
      const fenetre = fenetreDe(instant);
      setReste(Math.ceil(((fenetre + 1) * DUREE_FENETRE_MS - instant) / 1000));
      if (fenetre === affichee) return;
      affichee = fenetre;
      fabriquerJeton(cle.cle, cle.appareilId, restaurantId, fenetre)
        .then((texte) => actif && setImage(dessinerQr(texte)))
        .catch(() => actif && setEchec(true));
    };
    battre();
    const minuterie = setInterval(battre, 1000);
    return () => {
      actif = false;
      clearInterval(minuterie);
    };
  }, [cle, restaurantId]);

  if (echec) {
    return (
      <div role="alert" className="flex aspect-square flex-col items-center justify-center gap-4 text-center">
        <p>{textes.erreur}</p>
        <button type="button" onClick={() => void preparer()} className="btn btn-primary">
          {textes.reessayer}
        </button>
      </div>
    );
  }
  if (!image) {
    return (
      <div className="flex aspect-square items-center justify-center">
        <span className="loading loading-spinner loading-lg" aria-label={textes.preparation} />
      </div>
    );
  }

  const pleins = Math.ceil((reste * 1000 * TRAITS) / DUREE_FENETRE_MS);
  return (
    <div className="flex flex-col gap-4">
      <svg role="img" aria-label={textes.image} viewBox={`0 0 ${image.cote} ${image.cote}`} shapeRendering="crispEdges" className="h-auto w-full">
        <path d={image.trace} fill="currentColor" />
      </svg>
      <div aria-hidden className="flex gap-1.5 px-3">
        {Array.from({ length: TRAITS }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i < pleins ? "bg-accent" : "bg-base-200"}`} />
        ))}
      </div>
      <p className="text-center tabular-nums">{textes.nouveau.replace("{n}", String(reste))}</p>
    </div>
  );
}

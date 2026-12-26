"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Flashlight, FlashlightOff, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReponseScan } from "@/lib/scan/types";
import { Bouton } from "@/components/ui/bouton";
import { Message } from "@/components/ui/message";
import { ResultatScan } from "@/components/ui/resultat-scan";
import { creerLecteur, type Lecteur } from "./lecteur";

type Etat = { phase: "vise" } | { phase: "envoi" } | { phase: "resultat"; reponse: ReponseScan } | { phase: "erreur"; cle: "reseau" | "session" };
type ErreurCamera = "refusee" | "absente" | "nonSecurisee";

const PAUSE_MS = 150;
const DELAI_MS = 12_000;
/** Sans webcam, en développement seulement : coller une capture du QR remplace la caméra. */
const ESSAI_PAR_COLLAGE = process.env.NODE_ENV === "development";

/** Scanner plein écran : la caméra lit le QR toute seule, le serveur valide, le résultat couvre l'écran (F-20, F-21). */
export function Scanner({ restaurant, servis: servisAuDepart }: { restaurant: string; servis: number }) {
  const t = useTranslations("scan");
  const [etat, setEtat] = useState<Etat>({ phase: "vise" });
  const [camera, setCamera] = useState<ErreurCamera | null>(null);
  const [essai, setEssai] = useState(0);
  const [servis, setServis] = useState(servisAuDepart);
  const [lampe, setLampe] = useState<boolean | null>(null);
  const [captureIllisible, setCaptureIllisible] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const piste = useRef<MediaStreamTrack | null>(null);
  /** Vrai pendant l'envoi et l'affichage d'un résultat : la caméra tourne mais ne lit plus. */
  const occupe = useRef(false);
  /** Dernier code accepté : encore affiché chez le client, il ne doit pas être envoyé deux fois. */
  const dernierAccepte = useRef<string | null>(null);

  const envoyer = useCallback(async (code: string) => {
    occupe.current = true;
    setEtat({ phase: "envoi" });
    try {
      const reponse = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }), signal: AbortSignal.timeout(DELAI_MS) });
      if (reponse.status === 401) return setEtat({ phase: "erreur", cle: "session" });
      if (!reponse.ok) return setEtat({ phase: "erreur", cle: "reseau" });
      const resultat = (await reponse.json()) as ReponseScan;
      if (resultat.ok) {
        dernierAccepte.current = code;
        setServis((n) => n + 1);
      }
      setEtat({ phase: "resultat", reponse: resultat });
    } catch {
      setEtat({ phase: "erreur", cle: "reseau" });
    }
  }, []);

  useEffect(() => {
    let actif = true;
    let flux: MediaStream | null = null;
    let minuterie: ReturnType<typeof setTimeout>;

    async function demarrer() {
      // Un navigateur ne donne la caméra qu'à une adresse https (ou à localhost).
      if (!navigator.mediaDevices?.getUserMedia) return setCamera("nonSecurisee");
      let lecteur: Lecteur;
      try {
        [flux, lecteur] = await Promise.all([navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false }), creerLecteur()]);
      } catch (erreur) {
        if (actif) setCamera(erreur instanceof DOMException && erreur.name === "NotAllowedError" ? "refusee" : "absente");
        return;
      }
      const ecran = video.current;
      if (!actif || !ecran) return flux.getTracks().forEach((p) => p.stop());
      piste.current = flux.getVideoTracks()[0] ?? null;
      const capacites = piste.current?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
      setLampe(capacites?.torch ? false : null);
      ecran.srcObject = flux;
      await ecran.play().catch(() => {});

      const lire = async () => {
        if (!occupe.current && ecran.readyState >= 2 && !document.hidden) {
          const code = await lecteur(ecran).catch(() => null);
          if (!actif) return;
          if (code && !occupe.current && code !== dernierAccepte.current) void envoyer(code);
        }
        if (actif) minuterie = setTimeout(lire, PAUSE_MS);
      };
      void lire();
    }

    void demarrer();
    return () => {
      actif = false;
      clearTimeout(minuterie);
      flux?.getTracks().forEach((p) => p.stop());
    };
  }, [envoyer, essai]);

  useEffect(() => {
    if (!ESSAI_PAR_COLLAGE) return;
    async function coller(e: ClipboardEvent) {
      const image = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
      if (!image || occupe.current) return;
      occupe.current = true;
      try {
        const [lecteur, bitmap] = await Promise.all([creerLecteur(), createImageBitmap(image)]);
        const code = await lecteur(bitmap);
        setCaptureIllisible(!code);
        // Un code déjà accepté est renvoyé exprès : c'est ainsi que l'on vérifie l'anti-rejeu.
        if (code) return await envoyer(code);
      } catch {
        setCaptureIllisible(true);
      }
      occupe.current = false;
    }
    const ecouter = (e: ClipboardEvent) => void coller(e);
    document.addEventListener("paste", ecouter);
    return () => document.removeEventListener("paste", ecouter);
  }, [envoyer]);

  function suivant() {
    occupe.current = false;
    setEtat({ phase: "vise" });
  }

  async function basculerLampe() {
    const allumer = !lampe;
    try {
      await piste.current?.applyConstraints({ advanced: [{ torch: allumer } as MediaTrackConstraintSet] });
      setLampe(allumer);
    } catch {
      setLampe(null);
    }
  }

  const resultat = etat.phase === "resultat" ? etat.reponse : null;
  return (
    <div className="flex min-h-dvh flex-col gap-5 px-4 pt-6 pb-5">
      <header className="flex items-end justify-between gap-4 px-2">
        <div className="min-w-0">
          <p className="truncate">{restaurant}</p>
          <h1 className="text-titre">{t("titre")}</h1>
        </div>
        <p className="shrink-0 text-right font-titre">
          <span className="block text-titre font-semibold text-accent tabular-nums">{servis}</span>
          <span className="text-petit">{t("servis", { n: servis })}</span>
        </p>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-5">
        {camera ? (
          <div className="flex flex-col gap-4">
            <Message ton="erreur">{t(`camera.${camera}`)}</Message>
            <Bouton
              onClick={() => {
                setCamera(null);
                setEssai((n) => n + 1);
              }}
            >
              {t("camera.reessayer")}
            </Bouton>
          </div>
        ) : (
          <>
            <div className="relative aspect-square w-full max-w-80 overflow-hidden rounded-bloc border-4 border-accent bg-surface">
              <video ref={video} muted playsInline aria-label={t("camera.image")} className="size-full object-cover" />
              {etat.phase === "envoi" && (
                <div className="absolute inset-0 flex items-center justify-center bg-base-100/80">
                  <span className="loading loading-spinner loading-lg" aria-label={t("envoi")} />
                </div>
              )}
            </div>
            <p role="status" className="text-center font-titre text-sous-titre font-semibold">
              {t(etat.phase === "envoi" ? "envoi" : "visez")}
            </p>
          </>
        )}
        {ESSAI_PAR_COLLAGE && <Message ton={captureIllisible ? "erreur" : "info"}>{t(captureIllisible ? "essai.illisible" : "essai.aide")}</Message>}
      </div>

      <div className="flex gap-3">
        <Bouton href="/search" variante="secondaire" taille="grand" className="flex-1">
          <Search aria-hidden size={22} />
          {t("chercher")}
        </Bouton>
        {lampe !== null && (
          <Bouton variante="discret" taille="grand" onClick={() => void basculerLampe()} aria-pressed={lampe} aria-label={t("lampe")}>
            {lampe ? <FlashlightOff aria-hidden size={24} /> : <Flashlight aria-hidden size={24} />}
          </Bouton>
        )}
      </div>

      {(resultat || etat.phase === "erreur") && (
        <div className={`fixed inset-0 z-10 flex flex-col justify-between gap-4 overflow-y-auto p-4 ${resultat?.ok ? "bg-success text-success-content" : "bg-error text-error-content"}`}>
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4">
            {resultat?.ok ? (
              <>
                <ResultatScan statut="accepte" detail={resultat.nom} complement={t("verifiez")} />
                <p className="text-center font-titre font-semibold">
                  {resultat.restants === null ? (
                    <span className="text-titre">{t("illimite")}</span>
                  ) : (
                    <>
                      <span className="block text-geant tabular-nums">{resultat.restants}</span>
                      <span className="text-sous-titre">{t("restants", { n: resultat.restants, total: resultat.total ?? 0 })}</span>
                    </>
                  )}
                </p>
              </>
            ) : resultat ? (
              <ResultatScan
                statut="refuse"
                detail={resultat.quand ? t(`refus.${resultat.motif}Quand` as "refus.expireQuand", { quand: resultat.quand }) : t(`refus.${resultat.motif}`)}
                complement={[resultat.nom, t(`suite.${resultat.motif}`)].filter(Boolean).join(". ")}
              />
            ) : (
              etat.phase === "erreur" && <ResultatScan statut="refuse" detail={t(`erreurs.${etat.cle}`)} complement={t(`erreurs.${etat.cle}Suite`)} />
            )}
          </div>
          <button type="button" onClick={suivant} autoFocus className="btn mx-auto w-full max-w-md border-0 bg-success-content btn-lg font-titre text-base-content" data-theme="fadidi">
            {t("suivant")}
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { formaterHeure } from "@/lib/format";
import { garder, lireFile, oublierFinis, terminer, type ScanGarde } from "@/lib/hors-ligne/file";
import { controlerSansReseau } from "@/lib/scan/differe";
import { envoyerScan, heureServeur, type Resultat, type ResultatScanner } from "./envoyer-scan";

const NOUVEL_ESSAI_MS = 15_000;
const RECHARGE = "fadidi-recharge";
const PAUSE_RECHARGE_MS = 60_000;

/**
 * Page ouverte sans réseau : Clerk n'a pas pu se charger et ne sait plus renouveler la session. Recharger la
 * page le remet en route. Au plus une fois par minute ; les scans en attente sont gardés dans le téléphone.
 */
function recharger() {
  if (Date.now() - Number(sessionStorage.getItem(RECHARGE) ?? 0) < PAUSE_RECHARGE_MS) return;
  sessionStorage.setItem(RECHARGE, String(Date.now()));
  window.location.reload();
}

type FileScans = {
  scans: ScanGarde[];
  enLigne: boolean;
  /** La session est fermée : les scans attendent que le serveur se reconnecte. */
  deconnecte: boolean;
  /** Valide un code, ou le garde dans le téléphone s'il n'y a pas de réseau. */
  scanner: (code: string) => Promise<ResultatScanner>;
  effacerFinis: () => Promise<void>;
};

const Contexte = createContext<FileScans | null>(null);

export function useFileScans(): FileScans {
  const file = useContext(Contexte);
  if (!file) throw new Error("useFileScans doit être utilisé dans FileScansProvider");
  return file;
}

/** Garde les scans faits sans réseau et les envoie dès qu'il revient, sur toutes les pages du serveur (F-22). */
export function FileScansProvider({ utilisateurId, restaurantId, children }: { utilisateurId: string; restaurantId: string; children: React.ReactNode }) {
  const { getToken } = useAuth();
  const clerk = useClerk();
  const [scans, setScans] = useState<ScanGarde[]>([]);
  const [enLigne, setEnLigne] = useState(true);
  const [deconnecte, setDeconnecte] = useState(false);
  const envoiEnCours = useRef(false);
  /** Vrai après un échec : les scans suivants sont gardés tout de suite, sans attendre 12 secondes chacun. */
  const coupe = useRef(false);

  const relire = useCallback(async () => {
    try {
      setScans(await lireFile(utilisateurId, restaurantId));
    } catch {
      // Navigation privée ou stockage bloqué : le scanner marche, mais seulement avec du réseau.
    }
  }, [utilisateurId, restaurantId]);

  const demander = useCallback(
    async (corps: { code: string; differe?: true }): Promise<Resultat> => {
      const resultat = await envoyerScan(corps);
      if (!("erreur" in resultat) || resultat.erreur !== "session") return resultat;
      if (!clerk.loaded) return resultat;
      // Après une coupure, la session courte de Clerk a expiré : on la renouvelle et on réessaie une fois.
      const jeton = await getToken({ skipCache: true }).catch(() => null);
      return jeton ? envoyerScan(corps) : resultat;
    },
    [clerk, getToken],
  );

  const synchroniser = useCallback(async () => {
    if (envoiEnCours.current || !navigator.onLine) return;
    envoiEnCours.current = true;
    try {
      const attente = (await lireFile(utilisateurId, restaurantId)).filter((s) => s.etat === "attente");
      for (const { cle, code } of attente) {
        const r = await demander({ code, differe: true });
        if ("erreur" in r) {
          setDeconnecte(r.erreur === "session");
          // Une panne sur ce scan ne doit pas bloquer les suivants ; sans réseau, inutile d'insister.
          if (r.erreur === "serveur") continue;
          coupe.current = r.erreur === "reseau";
          if (r.erreur === "session" && !clerk.loaded) recharger();
          break;
        }
        coupe.current = false;
        setDeconnecte(false);
        if (r.ok) await terminer(cle, { etat: "valide", nom: r.nom });
        else if (r.motif === "tropVite") break;
        else if (r.motif === "codeUtilise") {
          // Sans heure, le premier envoi est peut-être encore en cours : on redemandera.
          if (r.quand) await terminer(cle, { etat: "deja", nom: r.nom, quand: r.quand });
        } else await terminer(cle, { etat: "refuse", nom: r.nom, motif: r.motif, quand: r.quand });
        await relire();
      }
    } catch {
      // Stockage illisible : les scans restent en attente.
    } finally {
      envoiEnCours.current = false;
      await relire();
    }
  }, [clerk, demander, relire, restaurantId, utilisateurId]);

  useEffect(() => {
    const changer = () => {
      setEnLigne(navigator.onLine);
      if (navigator.onLine) void synchroniser();
    };
    void relire();
    changer();
    window.addEventListener("online", changer);
    window.addEventListener("offline", changer);
    document.addEventListener("visibilitychange", changer);
    return () => {
      window.removeEventListener("online", changer);
      window.removeEventListener("offline", changer);
      document.removeEventListener("visibilitychange", changer);
    };
  }, [relire, synchroniser]);

  const nbAttente = scans.filter((s) => s.etat === "attente").length;
  useEffect(() => {
    if (nbAttente === 0) return;
    // « En ligne » ne veut pas dire que le réseau passe : on réessaie tant qu'il reste des scans.
    const minuterie = setInterval(() => void synchroniser(), NOUVEL_ESSAI_MS);
    return () => clearInterval(minuterie);
  }, [nbAttente, synchroniser]);

  const scanner = useCallback(
    async (code: string): Promise<ResultatScanner> => {
      if (navigator.onLine && !coupe.current) {
        const resultat = await demander({ code });
        if (!("erreur" in resultat) || (resultat.erreur === "session" && clerk.loaded)) return resultat;
      }
      const controle = controlerSansReseau(code, restaurantId, heureServeur());
      if (!controle.ok) return { ok: false, motif: controle.motif };
      try {
        const memeClient = (await lireFile(utilisateurId, restaurantId)).findLast((s) => s.appareilId === controle.appareilId && s.etat === "attente");
        const garde = await garder({ cle: controle.cle, code, appareilId: controle.appareilId, utilisateurId, restaurantId, scanneLe: heureServeur(), etat: "attente" });
        if (garde === "pleine") return { ok: false, erreur: "filePleine" };
        if (garde === "doublon") return { ok: false, motif: "codeUtilise" };
        coupe.current = true;
        // Demande au navigateur de ne pas effacer la file s'il manque de place.
        void navigator.storage?.persist?.().catch(() => false);
        await relire();
        return { ok: "attente", dejaVuA: memeClient && formaterHeure(new Date(memeClient.scanneLe)) };
      } catch {
        return { ok: false, erreur: "reseau" };
      }
    },
    [clerk, demander, relire, restaurantId, utilisateurId],
  );

  const effacerFinis = useCallback(async () => {
    await oublierFinis(utilisateurId).catch(() => {});
    await relire();
  }, [relire, utilisateurId]);

  const valeur = useMemo(() => ({ scans, enLigne, deconnecte, scanner, effacerFinis }), [scans, enLigne, deconnecte, scanner, effacerFinis]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

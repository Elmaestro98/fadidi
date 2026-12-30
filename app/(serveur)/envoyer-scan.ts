import type { ReponseScan } from "@/lib/scan/types";

const DELAI_MS = 12_000;

/** « reseau » : aucune réponse ; « serveur » : Fadidi a répondu par une panne. */
type Echec = { ok: false; erreur: "reseau" | "serveur" | "session" };
/** Réponse du serveur, ou raison pour laquelle il n'a pas répondu. */
export type Resultat = ReponseScan | Echec;
/** Scan gardé dans le téléphone (F-22) ; `dejaVuA` : heure d'un autre scan du même client, encore en attente. */
export type ScanEnAttente = { ok: "attente"; dejaVuA?: string };
export type ResultatScanner = Resultat | ScanEnAttente | { ok: false; erreur: "filePleine" };

let decalageMs = 0;
/** Heure corrigée sur celle du serveur, connue depuis sa dernière réponse. */
export const heureServeur = () => Date.now() + decalageMs;

type Corps = { code: string; differe?: true } | { clientId: string; cle: string };

/** Demande un décompte à /api/scan. Ne lève jamais d'erreur. */
export async function envoyerScan(corps: Corps): Promise<Resultat> {
  try {
    const reponse = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(DELAI_MS) });
    const date = Date.parse(reponse.headers.get("Date") ?? "");
    if (!Number.isNaN(date)) decalageMs = date - Date.now();
    if (reponse.status === 401) return { ok: false, erreur: "session" };
    if (!reponse.ok) return { ok: false, erreur: "serveur" };
    return (await reponse.json()) as ReponseScan;
  } catch {
    return { ok: false, erreur: "reseau" };
  }
}

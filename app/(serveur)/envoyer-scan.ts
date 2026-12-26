import type { ReponseScan } from "@/lib/scan/types";

const DELAI_MS = 12_000;

/** Réponse du serveur, ou raison pour laquelle il n'a pas répondu. */
export type Resultat = ReponseScan | { ok: false; erreur: "reseau" | "session" };

/** Demande un décompte à /api/scan. Ne lève jamais d'erreur. */
export async function envoyerScan(corps: { code: string } | { clientId: string; cle: string }): Promise<Resultat> {
  try {
    const reponse = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(DELAI_MS) });
    if (reponse.status === 401) return { ok: false, erreur: "session" };
    if (!reponse.ok) return { ok: false, erreur: "reseau" };
    return (await reponse.json()) as ReponseScan;
  } catch {
    return { ok: false, erreur: "reseau" };
  }
}

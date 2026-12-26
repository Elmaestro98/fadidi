import "server-only";
import { getRedis } from "@/lib/redis";

/** Un jeton est accepté 60 s au plus : on retient sa clé un peu plus longtemps. */
const RETENUE_S = 180;
const SCANS_PAR_MINUTE = 60;

const cle = (jetonQr: string) => `qr:${jetonQr}`;

/**
 * Réserve un jeton (règle absolue 4) et compte les scans du serveur dans la minute (cahier, section 7.4).
 * Si Redis ne répond pas, le repas n'est pas bloqué : la contrainte unique Repas.jetonQr refuse encore
 * tout jeton déjà consommé.
 */
export async function reserverJeton(jetonQr: string, serveurId: string): Promise<"ok" | "utilise" | "tropVite"> {
  try {
    const debit = `debit:scan:${serveurId}:${Math.floor(Date.now() / 60_000)}`;
    const [reserve, scans] = await getRedis().multi().set(cle(jetonQr), 1, { nx: true, ex: RETENUE_S }).incr(debit).expire(debit, 120).exec<[string | null, number, number]>();
    if (reserve === null) return "utilise";
    if (scans <= SCANS_PAR_MINUTE) return "ok";
    await libererJeton(jetonQr);
    return "tropVite";
  } catch (erreur) {
    console.error("Redis indisponible pendant un scan", erreur instanceof Error ? erreur.name : "inconnue");
    return "ok";
  }
}

/** Scan refusé, aucun repas décompté : le même code peut être présenté de nouveau. */
export async function libererJeton(jetonQr: string): Promise<void> {
  await getRedis()
    .del(cle(jetonQr))
    .catch(() => console.error("Jeton non libéré dans Redis"));
}

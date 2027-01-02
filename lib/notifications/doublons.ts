import "server-only";
import { getRedis } from "@/lib/redis";

const PAR_LOT = 200;

/** Garde les messages jamais envoyés : Vercel peut lancer deux fois la même tâche, chaque message ne part qu'une fois. */
export async function garderNouveaux<T>(messages: T[], cle: (message: T) => string): Promise<T[]> {
  const nouveaux: T[] = [];
  for (let i = 0; i < messages.length; i += PAR_LOT) {
    const lot = messages.slice(i, i + PAR_LOT);
    const demande = getRedis().pipeline();
    for (const m of lot) demande.set(`rappel:${cle(m)}`, 1, { nx: true, ex: 2 * 86_400 });
    const reponses = await demande.exec<(string | null)[]>();
    nouveaux.push(...lot.filter((_, k) => reponses[k] !== null));
  }
  return nouveaux;
}

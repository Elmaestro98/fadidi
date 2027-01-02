import "server-only";
import { Redis } from "@upstash/redis";
import { getEnv } from "@/lib/env";

let client: Redis | undefined;

/** Client Upstash Redis (HTTP), créé au premier usage. */
export function getRedis(): Redis {
  if (!client) {
    const env = getEnv();
    client = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
  }
  return client;
}

/** Vrai tant que ce compteur n'a pas dépassé son maximum dans l'heure. */
export async function permis(cle: string, max: number): Promise<boolean> {
  const [n] = await getRedis().multi().incr(cle).expire(cle, 3600, "NX").exec<[number, number]>();
  return n <= max;
}

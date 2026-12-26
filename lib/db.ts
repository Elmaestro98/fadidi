import "server-only";
import { PrismaClient } from "@prisma/client";

/**
 * Client Prisma unique. En développement, le rechargement à chaud recrée les
 * modules : on garde le client sur globalThis pour ne pas ouvrir une nouvelle
 * connexion à chaque modification.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Neon s'endort après 5 minutes sans activité et met parfois plusieurs secondes à se réveiller, surtout avec
 * une connexion lente. Délais par défaut de Prisma : 5 s pour ouvrir une connexion, 10 s pour en attendre une
 * libre. Le second doit rester plus long que le premier, sinon les requêtes en file abandonnent pendant que
 * les connexions s'ouvrent encore. Un réglage déjà présent dans l'URL est respecté.
 */
const DELAIS = { connect_timeout: 15, pool_timeout: 30 };

function adresseBase(): string | undefined {
  let adresse = process.env.DATABASE_URL;
  if (!adresse) return undefined;
  for (const [nom, secondes] of Object.entries(DELAIS)) {
    if (!new RegExp(`[?&]${nom}=`).test(adresse)) adresse += `${adresse.includes("?") ? "&" : "?"}${nom}=${secondes}`;
  }
  return adresse;
}

export const db = globalForPrisma.prisma ?? new PrismaClient({ datasourceUrl: adresseBase() });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

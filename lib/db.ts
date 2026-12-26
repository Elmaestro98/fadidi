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
 * une connexion lente. Prisma abandonne après 5 s par défaut : on lui en laisse 15, sauf réglage dans l'URL.
 */
function adresseBase(): string | undefined {
  const adresse = process.env.DATABASE_URL;
  if (!adresse || /[?&]connect_timeout=/.test(adresse)) return adresse;
  return `${adresse}${adresse.includes("?") ? "&" : "?"}connect_timeout=15`;
}

export const db = globalForPrisma.prisma ?? new PrismaClient({ datasourceUrl: adresseBase() });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

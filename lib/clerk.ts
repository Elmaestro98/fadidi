import "server-only";
import { createClerkClient } from "@clerk/backend";
import { getEnv } from "@/lib/env";

let client: ReturnType<typeof createClerkClient> | undefined;

/**
 * Client de l'API Clerk (Backend API), avec la clé secrète. Côté serveur uniquement.
 * Construit avec @clerk/backend pour servir aussi bien dans Next.js que dans les scripts.
 */
export function getClerk() {
  if (!client) {
    const env = getEnv();
    client = createClerkClient({ secretKey: env.CLERK_SECRET_KEY, publishableKey: env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY });
  }
  return client;
}

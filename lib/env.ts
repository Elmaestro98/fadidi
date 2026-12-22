import "server-only";
import { z } from "zod";

/**
 * Variables d'environnement côté serveur, vérifiées par Zod.
 * Seules celles du lot 0 sont obligatoires ; les autres le deviendront
 * dans le lot qui les utilise (Clerk au lot 2, QR au lot 5, etc.).
 */
const schema = z.object({
  DATABASE_URL: z.url(),
  DIRECT_URL: z.url(),
  UPSTASH_REDIS_REST_URL: z.url(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
});

export type Env = z.infer<typeof schema>;

let cache: Env | undefined;

/** Lit et vérifie les variables au premier appel, puis les garde en mémoire. */
export function getEnv(): Env {
  if (cache) return cache;
  const result = schema.safeParse(process.env);
  if (!result.success) {
    // On affiche le nom des variables en cause, jamais leur valeur.
    const missing = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Variables d'environnement manquantes ou invalides : ${missing}. Voir .env.example.`);
  }
  cache = result.data;
  return cache;
}

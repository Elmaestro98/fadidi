import "server-only";
import { z } from "zod";
import { listeEmails } from "@/lib/auth/super-admin";

/**
 * Variables d'environnement côté serveur, vérifiées par Zod.
 * Seules celles du lot 0 sont obligatoires ; les autres le deviendront
 * dans le lot qui les utilise (Clerk au lot 2, QR au lot 5, etc.).
 */

/** Message d'erreur : « est absente » si la variable manque, sinon la règle à respecter. */
const erreur = (regle: string) => (issue: { input?: unknown }) => (issue.input === undefined ? "est absente" : regle);

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/, error: erreur("doit commencer par postgresql://") });

/** Vrai si l'adresse pointe vers Neon. */
function estNeon(url: URL) {
  return url.hostname.endsWith(".neon.tech");
}

const schema = z
  .object({
    // Neon : adresse poolée (hôte en -pooler), pour l'application.
    DATABASE_URL: postgresUrl,
    // Neon : adresse directe (hôte sans -pooler), pour les migrations Prisma.
    DIRECT_URL: postgresUrl,
    UPSTASH_REDIS_REST_URL: z.url({ protocol: /^https$/, error: erreur("doit commencer par https://") }),
    UPSTASH_REDIS_REST_TOKEN: z.string({ error: erreur("doit être un texte") }).min(1, "est vide"),
    // Lot 2 : Clerk (Dashboard Clerk > API keys).
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string({ error: erreur("doit être un texte") }).startsWith("pk_", "doit commencer par pk_"),
    CLERK_SECRET_KEY: z.string({ error: erreur("doit être un texte") }).startsWith("sk_", "doit commencer par sk_"),
    // Lot 5 : clé des QR repas (règle absolue 4). La changer rend tous les QR affichés inutilisables.
    QR_SIGNING_SECRET: z.string({ error: erreur("doit être un texte") }).min(32, "doit faire au moins 32 caractères"),
    // Emails des super-admins, séparés par des virgules. Absente : personne n'a accès à /admin.
    SUPER_ADMIN_EMAILS: listeEmails,
    // Adresse publique de l'application, pour les liens de connexion (QR, WhatsApp).
    APP_URL: z.url({ protocol: /^https?$/, error: "doit commencer par http:// ou https://" }).default("http://localhost:3000"),
  })
  .superRefine((env, ctx) => {
    // Oubliée en production, elle enverrait les clients vers « localhost » depuis leur QR de connexion.
    if (process.env.VERCEL_ENV === "production" && !env.APP_URL.startsWith("https://")) {
      ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "doit être l'adresse publique, en https://" });
    }

    // Les deux adresses Neon se ressemblent : on vérifie qu'elles ne sont pas inversées.
    const poolee = new URL(env.DATABASE_URL);
    const directe = new URL(env.DIRECT_URL);

    if (estNeon(poolee) && !poolee.hostname.includes("-pooler")) {
      ctx.addIssue({ code: "custom", path: ["DATABASE_URL"], message: "doit être l'adresse poolée de Neon (hôte en -pooler)" });
    }
    if (estNeon(directe) && directe.hostname.includes("-pooler")) {
      ctx.addIssue({ code: "custom", path: ["DIRECT_URL"], message: "doit être l'adresse directe de Neon (hôte sans -pooler)" });
    }
    for (const [nom, url] of [["DATABASE_URL", poolee], ["DIRECT_URL", directe]] as const) {
      if (estNeon(url) && url.searchParams.get("sslmode") !== "require") {
        ctx.addIssue({ code: "custom", path: [nom], message: "doit contenir sslmode=require (Neon exige le chiffrement)" });
      }
    }
  });

export type Env = z.infer<typeof schema>;

let cache: Env | undefined;

/** Lit et vérifie les variables au premier appel, puis les garde en mémoire. */
export function getEnv(): Env {
  if (cache) return cache;
  const result = schema.safeParse(process.env);
  if (!result.success) {
    // On affiche le nom de la variable et la règle non respectée, jamais sa valeur.
    const problemes = result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join(" ; ");
    throw new Error(`Variables d'environnement incorrectes : ${problemes}. Voir .env.example.`);
  }
  cache = result.data;
  return cache;
}

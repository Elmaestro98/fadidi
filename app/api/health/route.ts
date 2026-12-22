import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getRedis } from "@/lib/redis";

export const dynamic = "force-dynamic";

/**
 * Vérification du lot 0 : les variables sont-elles présentes et Redis répond-il ?
 * La base se teste avec `npm run db:test` tant qu'elle n'a pas de table (lot 3).
 * Disponible seulement en développement ; renvoie 404 en production.
 * Ne renvoie jamais de valeur secrète, seulement ok / erreur.
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }

  try {
    getEnv();
  } catch (error) {
    const env = error instanceof Error ? error.message : "erreur";
    return NextResponse.json({ env, redis: "non testé" }, { status: 500 });
  }

  let redis = "erreur";
  try {
    redis = (await getRedis().ping()) === "PONG" ? "ok" : "erreur";
  } catch (error) {
    console.error("[sante] redis", error);
  }

  return NextResponse.json({ env: "ok", redis }, { status: redis === "ok" ? 200 : 500 });
}

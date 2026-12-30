import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { getRedis } from "@/lib/redis";

export const dynamic = "force-dynamic";

/**
 * « Fadidi répond-il ? » Adresse appelée par la sonde externe (cahier 7.2). Elle vérifie les réglages et Redis,
 * mais pas la base : une sonde régulière empêcherait Neon de s'endormir et userait son forfait gratuit.
 * En production, la réponse ne donne aucun détail ; en développement, elle nomme le réglage fautif.
 */
export async function GET() {
  const detailler = process.env.NODE_ENV !== "production";
  try {
    getEnv();
    if ((await getRedis().ping()) !== "PONG") throw new Error("Redis ne répond pas");
    return NextResponse.json({ etat: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch (erreur) {
    console.error("Contrôle de santé en échec", erreur instanceof Error ? erreur.name : "inconnue");
    const detail = detailler && erreur instanceof Error ? erreur.message : undefined;
    return NextResponse.json({ etat: "panne", detail }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

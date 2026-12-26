import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { lireVersion } from "@/lib/stats/direct";

export const dynamic = "force-dynamic";

/**
 * « Les chiffres ont-ils changé ? » Appelée toutes les quelques secondes par le tableau de bord. Ne lit que
 * Redis, pour laisser la base dormir, et ne renvoie qu'un numéro sans signification, pour l'équipe de la
 * session. Les chiffres, eux, passent toujours par la page, qui vérifie le rôle.
 */
export async function GET() {
  const { orgId } = await auth();
  if (!orgId) return NextResponse.json(null, { status: 401 });
  const version = await lireVersion(orgId);
  return NextResponse.json({ version }, { status: version === null ? 503 : 200 });
}

import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { lireConfirmation } from "@/lib/scan/confirmation";

export const dynamic = "force-dynamic";

/**
 * « Mon repas vient-il d'être validé ? » (F-04). Appelée toutes les quelques secondes par « Mon QR » :
 * elle ne lit que Redis, jamais la base, et seulement pour la personne de la session.
 */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json(null, { status: 401 });
  try {
    return NextResponse.json(await lireConfirmation(userId));
  } catch {
    return NextResponse.json(null, { status: 503 });
  }
}

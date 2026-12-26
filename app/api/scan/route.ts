import { NextResponse } from "next/server";
import { z } from "zod";
import { lireSessionEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { verifierJeton } from "@/lib/qr/graine";
import { lireJeton } from "@/lib/qr/jeton";
import { libererJeton, reserverJeton } from "@/lib/scan/anti-rejeu";
import { refuserCodeUtilise, validerRepas } from "@/lib/scan/decompte";
import type { ReponseScan } from "@/lib/scan/types";

export const dynamic = "force-dynamic";

const corps = z.object({ code: z.string().min(1).max(300) });
const repondre = (reponse: ReponseScan) => NextResponse.json(reponse);

/** Scan d'un QR repas : la seule route qui décompte un repas (cahier 5.4, règles absolues 1 à 4). */
export async function POST(requete: Request) {
  // 1. Le scanneur est membre actif du restaurant de sa session, serveur ou gérant.
  const session = await lireSessionEquipe("serveur");
  if (!session) return NextResponse.json({ erreur: "acces" }, { status: 401 });
  const { utilisateur, restaurant } = session;

  const lecture = corps.safeParse(await requete.json().catch(() => null));
  if (!lecture.success) return NextResponse.json({ erreur: "demande" }, { status: 400 });

  // 2. Le jeton est authentique, récent, pour ce restaurant, et jamais utilisé.
  const jeton = lireJeton(lecture.data.code);
  if (!jeton) return repondre({ ok: false, motif: "codeInvalide" });
  if (jeton.restaurantId !== restaurant.id) return repondre({ ok: false, motif: "autreRestaurant" });

  const appareil = await db.appareilClient.findUnique({
    where: { id: jeton.appareilId },
    select: { id: true, versionGraine: true, revoqueLe: true, utilisateur: { select: { id: true, nom: true } } },
  });
  if (!appareil) return repondre({ ok: false, motif: "codeInvalide" });
  if (appareil.revoqueLe) return repondre({ ok: false, motif: "telephoneBloque" });
  const etat = verifierJeton(jeton, getEnv().QR_SIGNING_SECRET, appareil.versionGraine, Date.now());
  if (etat !== "ok") return repondre({ ok: false, motif: etat === "faux" ? "codeInvalide" : "codePerime" });

  const client = appareil.utilisateur;
  const jetonQr = `${jeton.appareilId}:${jeton.fenetre}`;
  const reservation = await reserverJeton(jetonQr, utilisateur.id);
  if (reservation === "utilise") return repondre(await refuserCodeUtilise(jetonQr, restaurant.id, client.nom));
  if (reservation === "tropVite") return repondre({ ok: false, motif: "tropVite" });

  // 3 à 8. Abonnement, fermeture, créneau, maximum du jour, repas restants, décompte.
  try {
    const reponse = await validerRepas({ restaurant, serveurId: utilisateur.id, client, mode: "SCAN", appareilClientId: appareil.id, jetonQr });
    if (!reponse.ok && reponse.motif !== "codeUtilise") await libererJeton(jetonQr);
    return repondre(reponse);
  } catch (erreur) {
    await libererJeton(jetonQr);
    console.error("Scan impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return NextResponse.json({ erreur: "serveur" }, { status: 500 });
  }
}

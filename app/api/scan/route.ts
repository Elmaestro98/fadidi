import { after, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import { lireSessionEquipe, type SessionEquipe } from "@/lib/auth/espaces";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { verifierJeton } from "@/lib/qr/graine";
import { lireJeton } from "@/lib/qr/jeton";
import { libererJeton, reserverJeton } from "@/lib/scan/anti-rejeu";
import { deposerConfirmation } from "@/lib/scan/confirmation";
import { refuserCodeUtilise, validerRepas } from "@/lib/scan/decompte";
import { surveillerRythme } from "@/lib/scan/rythme";
import type { ReponseScan } from "@/lib/scan/types";
import { signalerChangement } from "@/lib/stats/direct";

export const dynamic = "force-dynamic";

const corps = z.union([
  /** QR du client. */
  z.object({ code: z.string().min(1).max(300) }),
  /** Client sans téléphone (F-25). La clé vient de la page : un double envoi ne compte qu'un repas. */
  z.object({ clientId: z.string().min(1).max(64), cle: z.uuid() }),
]);

type Client = { id: string; nom: string; clerkUserId: string };
type Identifie = { client: Client; jetonQr: string; appareilClientId?: string };

const CHAMPS = { id: true, nom: true, clerkUserId: true } as const;
const repondre = (reponse: ReponseScan) => NextResponse.json(reponse);

/** Seule route qui décompte un repas, par QR ou par recherche manuelle (cahier 5.4, règles absolues 1 à 4). */
export async function POST(requete: Request) {
  // 1. Le scanneur est membre actif du restaurant de sa session, serveur ou gérant.
  const session = await lireSessionEquipe("serveur");
  if (!session) return NextResponse.json({ erreur: "acces" }, { status: 401 });

  const lecture = corps.safeParse(await requete.json().catch(() => null));
  if (!lecture.success) return NextResponse.json({ erreur: "demande" }, { status: 400 });

  // 2. Qui est le client ? Par son code, ou choisi dans la liste des clients de CE restaurant.
  const demande = lecture.data;
  const identifie = "code" in demande ? await lireCode(demande.code, session.restaurant.id) : await lireClient(demande, session.restaurant.id);
  if ("ok" in identifie) return repondre(identifie);
  return valider(session, identifie, "code" in demande ? "SCAN" : "MANUEL");
}

/** Le jeton est authentique, récent et pour ce restaurant. */
async function lireCode(code: string, restaurantId: string): Promise<Identifie | ReponseScan> {
  const jeton = lireJeton(code);
  if (!jeton) return { ok: false, motif: "codeInvalide" };
  if (jeton.restaurantId !== restaurantId) return { ok: false, motif: "autreRestaurant" };

  const appareil = await db.appareilClient.findUnique({
    where: { id: jeton.appareilId },
    select: { id: true, versionGraine: true, revoqueLe: true, utilisateur: { select: CHAMPS } },
  });
  if (!appareil) return { ok: false, motif: "codeInvalide" };
  if (appareil.revoqueLe) return { ok: false, motif: "telephoneBloque" };
  const etat = verifierJeton(jeton, getEnv().QR_SIGNING_SECRET, appareil.versionGraine, Date.now());
  if (etat !== "ok") return { ok: false, motif: etat === "faux" ? "codeInvalide" : "codePerime" };
  return { client: appareil.utilisateur, jetonQr: `${jeton.appareilId}:${jeton.fenetre}`, appareilClientId: appareil.id };
}

async function lireClient({ clientId, cle }: { clientId: string; cle: string }, restaurantId: string): Promise<Identifie | ReponseScan> {
  const membre = await db.membre.findFirst({ where: { utilisateurId: clientId, restaurantId, role: Role.CLIENT, actif: true }, select: { utilisateur: { select: CHAMPS } } });
  return membre ? { client: membre.utilisateur, jetonQr: `manuel:${cle}` } : { ok: false, motif: "aucun" };
}

async function valider({ utilisateur, restaurant }: SessionEquipe, { client, jetonQr, appareilClientId }: Identifie, mode: "SCAN" | "MANUEL") {
  // Suite de l'étape 2 : jamais utilisé.
  const reservation = await reserverJeton(jetonQr, utilisateur.id);
  if (reservation === "utilise") return repondre(await refuserCodeUtilise(jetonQr, restaurant.id, client.nom));
  if (reservation === "tropVite") return repondre({ ok: false, motif: "tropVite" });

  // 3 à 8. Abonnement, fermeture, créneau, maximum du jour, repas restants, décompte.
  try {
    const reponse = await validerRepas({ restaurant, serveurId: utilisateur.id, client, mode, appareilClientId, jetonQr });
    if (reponse.ok) {
      signalerChangement(restaurant.clerkOrgId);
      // Après la réponse, pour ne pas ralentir le scan : un échec ici ne change rien au repas.
      after(async () => {
        const suites = await Promise.allSettled([
          deposerConfirmation(client.clerkUserId, { repasId: reponse.repasId, restaurant: restaurant.nom, restants: reponse.restants }),
          surveillerRythme(restaurant.id, utilisateur.id),
        ]);
        if (suites.some((s) => s.status === "rejected")) console.error("Suite d'un scan incomplète");
      });
    } else if (reponse.motif !== "codeUtilise") {
      await libererJeton(jetonQr);
    }
    return repondre(reponse);
  } catch (erreur) {
    await libererJeton(jetonQr);
    console.error("Scan impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return NextResponse.json({ erreur: "serveur" }, { status: 500 });
  }
}

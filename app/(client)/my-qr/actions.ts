"use server";

import { headers } from "next/headers";
import { exigerClient } from "@/lib/auth/espaces";
import { getEnv } from "@/lib/env";
import { retrouverAppareil } from "@/lib/qr/appareil";
import { calculerGraine } from "@/lib/qr/graine";

export type Preparation = { appareilId: string; graine: string; maintenant: number };

/** Donne à CE téléphone sa graine, pour fabriquer ses codes sans réseau (F-03). Le client vient de la session. */
export async function preparerQr(): Promise<Preparation> {
  const { utilisateur } = await exigerClient();
  const appareil = await retrouverAppareil(utilisateur.id, (await headers()).get("user-agent") ?? "");
  const graine = calculerGraine(getEnv().QR_SIGNING_SECRET, appareil.id, appareil.versionGraine).toString("base64url");
  return { appareilId: appareil.id, graine, maintenant: Date.now() };
}

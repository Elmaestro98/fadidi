"use server";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { userAgent } from "next/server";
import { z } from "zod";
import { ecrireJour } from "@/lib/fermetures/validation";
import { aujourdhui } from "@/lib/dates";
import { getEnv } from "@/lib/env";
import { SOURCES } from "@/lib/public/regles";
import { ajouterVisite, lireRestaurantPublic } from "@/lib/public/restaurant";
import { getRedis } from "@/lib/redis";

const visite = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,80}$/), source: z.enum(["image", "lien"]) });

/** Nombre de pages comptées par heure pour une même connexion : personne ne gonfle les chiffres en boucle. */
const MAX_PAR_HEURE = 30;

/**
 * Compte une visite, une seule fois par jour et par appareil. L'adresse du visiteur n'est jamais gardée : une
 * empreinte impossible à relire reste 24 h chez Upstash. Un échec est sans gravité, la page est déjà affichée.
 */
export async function compterVisite(slug: unknown, source: unknown): Promise<void> {
  const lecture = visite.safeParse({ slug, source });
  if (!lecture.success) return;
  try {
    const entetes = await headers();
    if (userAgent({ headers: entetes }).isBot) return;
    const restaurant = await lireRestaurantPublic(lecture.data.slug);
    if (!restaurant) return;

    const ip = entetes.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    const empreinte = (texte: string) => createHmac("sha256", getEnv().QR_SIGNING_SECRET).update(`visite:${ecrireJour(aujourdhui())}:${texte}`).digest("base64url");
    const compteur = `visites:debit:${empreinte(ip)}`;
    const [nouvelle, pages] = await getRedis()
      .multi()
      .set(`visites:vue:${restaurant.id}:${empreinte(`${ip}|${entetes.get("user-agent") ?? ""}`)}`, 1, { nx: true, ex: 86_400 })
      .incr(compteur)
      .expire(compteur, 3600)
      .exec<[string | null, number, number]>();
    if (nouvelle && pages <= MAX_PAR_HEURE) await ajouterVisite(restaurant.id, SOURCES[lecture.data.source]);
  } catch (erreur) {
    console.error("Visite non comptée", erreur instanceof Error ? erreur.name : "inconnue");
  }
}

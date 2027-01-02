"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import { exigerEquipe } from "@/lib/auth/espaces";
import { peutRecevoirQrClient } from "@/lib/auth/jetons";
import { db } from "@/lib/db";
import { lienWhatsapp } from "@/lib/public/regles";
import { remettreLien } from "@/lib/qr/connexion";
import { signalerChangement } from "@/lib/stats/direct";

export type EtatLien = { ok: true; /** Ouvre WhatsApp, message déjà écrit. Contient le lien : ne jamais le journaliser. */ href: string } | { ok: false; message: string };

/** Prépare le message WhatsApp d'un client du restaurant, avec un lien de connexion de 15 minutes (F-13). */
export async function preparerLien(clientId: string, numero: "telephone" | "telephone2"): Promise<EtatLien> {
  const { utilisateur, restaurant } = await exigerEquipe("gerant");
  const t = await getTranslations("lienClient");
  const choix = z.enum(["telephone", "telephone2"]).parse(numero);
  const membre = await db.membre.findFirst({
    where: { utilisateurId: z.string().min(1).max(64).parse(clientId), restaurantId: restaurant.id, role: Role.CLIENT, actif: true },
    select: { utilisateur: { select: { id: true, nom: true, telephone: true, telephone2: true } } },
  });
  // Toujours le numéro enregistré, jamais un numéro envoyé par la page.
  const telephone = membre?.utilisateur[choix];
  if (!membre || !telephone) return { ok: false, message: t("erreurs.numero") };
  const client = membre.utilisateur;
  if (!(await peutRecevoirQrClient(client.id))) return { ok: false, message: t("erreurs.equipe") };

  const lien = await remettreLien(client.id, restaurant.id, utilisateur.id);
  if (!lien.ok) return { ok: false, message: t(`erreurs.${lien.raison}`) };
  signalerChangement(restaurant.clerkOrgId);
  return { ok: true, href: lienWhatsapp(telephone, t("message", { nom: client.nom, restaurant: restaurant.nom, lien: lien.url })) };
}

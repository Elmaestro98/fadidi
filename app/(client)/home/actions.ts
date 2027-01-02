"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { exigerClient } from "@/lib/auth/espaces";
import { annulerChoix, choisir, type ResultatChoix } from "@/lib/menu/choix-service";
import { signalerChangement } from "@/lib/stats/direct";

const identifiant = z.string().min(1).max(64);

/** Null si c'est fait, sinon le message à montrer. */
async function repondre(resultat: ResultatChoix, restaurants: { id: string; clerkOrgId: string }[]): Promise<string | null> {
  revalidatePath("/home");
  if (!resultat.ok) return (await getTranslations("menuClient"))(`refus.${resultat.raison}`);
  // Les totaux du gérant se mettent à jour tout seuls.
  const restaurant = restaurants.find((r) => r.id === resultat.restaurantId);
  if (restaurant) signalerChangement(restaurant.clerkOrgId);
  return null;
}

/** Le client choisit un plat du menu, ou en change. Le client et ses restaurants viennent de la session. */
export async function choisirPlat(platDuMenuId: string): Promise<string | null> {
  const { utilisateur, restaurants } = await exigerClient();
  return repondre(await choisir(utilisateur.id, restaurants.map((r) => r.id), identifiant.parse(platDuMenuId)), restaurants);
}

export async function annulerPlat(menuId: string): Promise<string | null> {
  const { utilisateur, restaurants } = await exigerClient();
  return repondre(await annulerChoix(utilisateur.id, identifiant.parse(menuId)), restaurants);
}

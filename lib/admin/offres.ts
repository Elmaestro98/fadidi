import type { OffreSaas } from "@prisma/client";

/** Offres SaaS (cahier, section 11.2). Prix indicatifs, à valider avec les restaurants pilotes. */
export const OFFRES = ["STARTER", "PRO", "BUSINESS"] as const satisfies readonly OffreSaas[];

export const PRIX_MENSUEL: Record<OffreSaas, number> = { STARTER: 15_000, PRO: 35_000, BUSINESS: 75_000 };

/** Nombre maximum de clients avec un abonnement en cours ; null : sans limite. */
export const ABONNES_MAX: Record<OffreSaas, number | null> = { STARTER: 100, PRO: null, BUSINESS: null };

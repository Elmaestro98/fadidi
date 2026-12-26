import { z } from "zod";
import { ecartJours } from "@/lib/dates";
import { lireJour } from "@/lib/fermetures/validation";

export const TYPES_EXPORT = ["repas", "encaissements", "abonnes"] as const;
export const FORMATS_EXPORT = ["pdf", "excel"] as const;
export type TypeExport = (typeof TYPES_EXPORT)[number];
export type FormatExport = (typeof FORMATS_EXPORT)[number];

/** Un an, année bissextile comprise. */
const JOURS_MAX = 366;

const date = z.string().transform((v, ctx) => {
  const j = lireJour(v);
  if (j) return j;
  ctx.addIssue({ code: "custom", message: "periode" });
  return z.NEVER;
});

/** Demande d'export (F-48). La liste des abonnés est une photo du jour : sa période est ignorée. */
export const schemaExport = z
  .object({ type: z.enum(TYPES_EXPORT), format: z.enum(FORMATS_EXPORT), debut: date, fin: date })
  .refine((v) => v.type === "abonnes" || (v.debut <= v.fin && ecartJours(v.debut, v.fin) < JOURS_MAX), { message: "periode" });

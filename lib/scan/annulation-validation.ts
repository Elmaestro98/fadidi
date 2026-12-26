import { z } from "zod";
import { MOTIFS_ANNULATION } from "@/lib/scan/motifs";

/** Motif obligatoire, avec une précision pour « autre » (F-24). */
export const schemaAnnulation = z
  .object({ motif: z.enum(MOTIFS_ANNULATION), precision: z.string().trim().max(120).default("") })
  .refine((v) => v.motif !== "autre" || v.precision.length >= 3, { path: ["precision"] });

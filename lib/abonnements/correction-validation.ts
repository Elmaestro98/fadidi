import { z } from "zod";

/** Plus grande correction en une fois : au-delà, c'est presque toujours une faute de frappe. */
export const CORRECTION_MAX = 30;

/** Correction saisie par le gérant (F-45). Les messages sont des clés de messages/fr.json › correction.erreurs. */
export const schemaCorrection = z
  .object({
    sens: z.enum(["rendre", "retirer"], { error: "sens" }),
    nombre: z
      .string({ error: "nombre" })
      .trim()
      .regex(/^\d{1,3}$/, { error: "nombre" })
      .transform(Number)
      .pipe(z.number().min(1, { error: "nombre" }).max(CORRECTION_MAX, { error: "nombre" })),
    motif: z.string({ error: "motif" }).trim().min(3, { error: "motif" }).max(200, { error: "motif" }),
  })
  .transform(({ sens, nombre, motif }) => ({ variation: sens === "rendre" ? nombre : -nombre, motif }));

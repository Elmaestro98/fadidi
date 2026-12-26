import { z } from "zod";
import { telephoneSenegal } from "@/lib/telephone";

const numero = z.string({ error: "numero" }).pipe(telephoneSenegal);

/** Numéros d'un client (F-14) : le principal est obligatoire, le second facultatif et différent. */
export const schemaNumeros = z
  .object({ telephone: numero, telephone2: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), numero.nullable()) })
  .refine((v) => v.telephone !== v.telephone2, { path: ["telephone2"], error: "identiques" });

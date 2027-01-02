import { z } from "zod";
import { telephoneSenegal } from "@/lib/telephone";

const numero = z.string({ error: "numero" }).pipe(telephoneSenegal);

/** Numéros d'un client (F-14) : le principal est obligatoire, le second facultatif et différent. */
const numeros = z.object({ telephone: numero, telephone2: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), numero.nullable()) });
const differents = (v: z.output<typeof numeros>) => v.telephone !== v.telephone2;
const identiques = { path: ["telephone2"], error: "identiques" };
export const schemaNumeros = numeros.refine(differents, identiques);

const nom = z.string({ error: "nom" }).trim().min(2, { error: "nom" }).max(80, { error: "nom" });
/** Fenêtre « Modifier » de la liste des abonnés. */
export const schemaModification = numeros.extend({ nom }).refine(differents, identiques);
/** Fenêtre « Ajouter un abonné ». `numeroConfirme` : numéro que le gérant confirme quand il existe sous un autre nom. */
export const schemaAjout = z.object({ nom, telephone: numero, numeroConfirme: z.string().max(20).nullish() });

import { z } from "zod";

/**
 * Validation d'une formule saisie par le gérant (cahier 5.1, règle absolue 8).
 * Les messages d'erreur sont des clés de traduction (messages/fr.json › formules.erreurs).
 */

/** Nombre entier saisi dans un champ texte : « 25 000 » donne 25000 ; vide donne undefined. */
function entier(min: number, max: number, cle: string) {
  return z.preprocess(
    (v) => {
      if (typeof v !== "string") return v ?? undefined;
      const sansEspaces = v.replace(/[\s\u00a0\u202f]/g, "");
      return sansEspaces === "" ? undefined : Number(sansEspaces);
    },
    z.number({ error: cle }).int({ error: cle }).min(min, { error: cle }).max(max, { error: cle }),
  );
}

export const schemaFormule = z
  .object({
    nom: z.string({ error: "nom" }).trim().min(2, { error: "nom" }).max(60, { error: "nom" }),
    type: z.enum(["NOMBRE_REPAS", "DUREE"], { error: "type" }),
    prixFcfa: entier(0, 5_000_000, "prix"),
    nombreRepas: z.unknown(),
    dureeJours: entier(1, 366, "duree"),
    maxParJour: entier(1, 3, "maxParJour"),
    creneaux: z.array(z.enum(["MIDI", "SOIR"], { error: "creneaux" })).min(1, { error: "creneaux" }),
  })
  .transform((v, ctx) => {
    // Le nombre de repas n'a de sens que pour le type NOMBRE_REPAS ; il est ignoré pour DUREE.
    if (v.type === "DUREE") return { ...v, nombreRepas: null };
    const nombre = entier(1, 500, "nombreRepas").safeParse(v.nombreRepas);
    if (!nombre.success) {
      ctx.addIssue({ code: "custom", path: ["nombreRepas"], message: "nombreRepas" });
      return z.NEVER;
    }
    return { ...v, nombreRepas: nombre.data };
  });

export type FormuleValidee = z.output<typeof schemaFormule>;

/** Lit le formulaire HTML. */
export function lireFormulaireFormule(donnees: FormData) {
  return schemaFormule.safeParse({
    nom: donnees.get("nom"),
    type: donnees.get("type"),
    prixFcfa: donnees.get("prixFcfa"),
    nombreRepas: donnees.get("nombreRepas"),
    dureeJours: donnees.get("dureeJours"),
    maxParJour: donnees.get("maxParJour"),
    creneaux: donnees.getAll("creneaux"),
  });
}

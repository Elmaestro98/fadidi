import { z } from "zod";
import { telephoneSenegal } from "@/lib/telephone";

/** Rôles que le gérant peut donner (F-46). Un gérant n'est jamais créé depuis cet écran. */
export const ROLES_EQUIPE = ["SERVEUR", "CUISINE"] as const;
export type RoleEquipe = (typeof ROLES_EQUIPE)[number];

/**
 * Ajout d'un membre de l'équipe. Les messages sont des clés de messages/fr.json › personnel.erreurs.
 * Le numéro est obligatoire pour un serveur, facultatif en cuisine : la tablette n'en a pas (compte de poste).
 */
export const schemaPersonnel = z
  .object({
    nom: z.string({ error: "nom" }).trim().min(2, { error: "nom" }).max(80, { error: "nom" }),
    role: z.enum(ROLES_EQUIPE, { error: "role" }),
    telephone: z.string().trim().nullish(),
    /** Numéro que le gérant a vérifié, s'il est déjà connu sous un autre nom. */
    numeroConfirme: z.string().nullish(),
  })
  .transform((v, ctx) => {
    if (!v.telephone && v.role === "CUISINE") return { ...v, telephone: null };
    const lecture = telephoneSenegal.safeParse(v.telephone ?? "");
    if (lecture.success) return { ...v, telephone: lecture.data };
    ctx.addIssue({ code: "custom", path: ["telephone"], message: "telephone" });
    return z.NEVER;
  });

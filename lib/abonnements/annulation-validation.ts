import { z } from "zod";

/** Annulation d'un abonnement par le gérant (cahier 5.2). Les messages sont des clés de messages/fr.json › annulation.erreurs. */
export const schemaAnnulation = z.object({
  motif: z.string({ error: "motif" }).trim().min(3, { error: "motif" }).max(200, { error: "motif" }),
  /** FCFA entiers ; vide : rien n'est rendu. Les espaces de « 12 500 » sont acceptés. */
  montant: z
    .string()
    .default("")
    .transform((v) => v.replace(/\s/g, "") || "0")
    .pipe(z.string().regex(/^\d{1,8}$/, { error: "montant" }))
    .transform(Number),
  moyen: z.enum(["ESPECES", "WAVE", "ORANGE_MONEY"], { error: "moyen" }).default("ESPECES"),
});

type Vendu = { prixFcfa: number; nombreRepas: number | null; repasRestants: number | null };

/** Valeur des repas non pris, arrondie en dessous, moins ce que le client doit encore, sans dépasser ce qu'il a payé. Null pour un abonnement illimité. */
export function valeurRestante({ prixFcfa, nombreRepas, repasRestants }: Vendu, paye: number): number | null {
  if (!nombreRepas || repasRestants === null) return null;
  const du = Math.max(0, prixFcfa - paye);
  return Math.max(0, Math.min(paye, Math.floor((prixFcfa * repasRestants) / nombreRepas) - du));
}

/** Ce que le client a payé et qui ne lui a pas encore été rendu. */
export const resteRemboursable = (paiements: { nature: "ENCAISSEMENT" | "REMBOURSEMENT"; montantFcfa: number }[]) =>
  Math.max(0, paiements.reduce((n, p) => n + (p.nature === "REMBOURSEMENT" ? -p.montantFcfa : p.montantFcfa), 0));

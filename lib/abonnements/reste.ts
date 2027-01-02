import { z } from "zod";
import { resteRemboursable } from "@/lib/abonnements/annulation-validation";

/*
 * Reste à payer : prix de l'abonnement moins ce qui a été reçu. Il n'est écrit nulle part, toujours recalculé
 * à partir des paiements : il ne peut donc pas les contredire. Un abonnement annulé ne doit plus rien.
 */
type Paiements = Parameters<typeof resteRemboursable>[0];
export const resteAPayer = ({ prixFcfa, statut }: { prixFcfa: number; statut: string }, paiements: Paiements) =>
  statut === "ANNULE" ? 0 : Math.max(0, prixFcfa - resteRemboursable(paiements));

/** Versement d'un client. Les messages sont des clés de messages/fr.json › encaissement.erreurs. */
export const schemaVersement = z.object({
  montant: z
    .string({ error: "montant" })
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{1,7}$/, { error: "montant" }).transform(Number).pipe(z.number().min(1, { error: "montant" }))),
  moyen: z.enum(["ESPECES", "WAVE", "ORANGE_MONEY"], { error: "moyen" }),
  reference: z.string().trim().max(80, { error: "reference" }).nullish().transform((v) => v || null),
});

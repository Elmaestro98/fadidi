import { z } from "zod";

/**
 * Numéro sénégalais, accepté sous toutes ses formes courantes
 * (« 77 654 32 10 », « 776543210 », « +221 77 654 32 10 », « 00221776543210 »)
 * et rendu au format international : « +221776543210 ».
 * Seul l'indicatif +221 est autorisé (cahier, section 7.3).
 */
export const telephoneSenegal = z
  .string()
  .transform((saisie) => saisie.replace(/[\s.\-()]/g, "").replace(/^00/, "+"))
  .transform((n) => (n.startsWith("+") ? n : n.length === 12 && n.startsWith("221") ? `+${n}` : `+221${n}`))
  // 9 chiffres après +221 : mobiles (70, 71, 72, 75, 76, 77, 78) et fixes (33).
  .refine((n) => /^\+221(7[0125678]|33)\d{7}$/.test(n), "Numéro sénégalais invalide");

/** Affichage lisible : « +221776543210 » devient « 77 654 32 10 ». */
export function formaterTelephone(international: string): string {
  const local = international.replace(/^\+221/, "");
  return local.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4");
}

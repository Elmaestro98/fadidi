import { z } from "zod";

/**
 * SUPER_ADMIN_EMAILS : emails qui ouvrent l'espace super-admin, séparés par des virgules. Elle seule décide :
 * absente ou vide, personne n'y a accès. Jamais d'email écrit dans le code.
 */
export const listeEmails = z
  .string()
  .default("")
  .transform((v) => v.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))
  .pipe(z.array(z.email("doit contenir des emails séparés par des virgules")));

export const estSurLaListe = (email: string | null, liste: string[]) => email !== null && liste.includes(email.trim().toLowerCase());

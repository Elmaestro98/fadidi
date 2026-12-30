import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { fenetreDe, type JetonLu } from "@/lib/qr/jeton";

/**
 * Graine d'un appareil, calculée à partir de la clé QR_SIGNING_SECRET, qui ne quitte jamais le serveur.
 * Rien à stocker : la même graine se recalcule au scan. Changer versionGraine rend les anciens QR inutiles.
 */
export function calculerGraine(secret: string, appareilId: string, versionGraine: number): Buffer {
  return createHmac("sha256", secret).update(`graine.v1.${appareilId}.${versionGraine}`).digest();
}

/** La signature vient-elle bien de la graine de cet appareil ? Ne dit rien de l'âge du code. */
export function estAuthentique(jeton: JetonLu, secret: string, versionGraine: number): boolean {
  const attendue = createHmac("sha256", calculerGraine(secret, jeton.appareilId, versionGraine)).update(jeton.contenu).digest().subarray(0, 16);
  const recue = Buffer.from(jeton.signature, "base64url");
  return recue.length === attendue.length && timingSafeEqual(recue, attendue);
}

/**
 * Le jeton est-il authentique et récent ? Accepté dans sa tranche de 30 s et la précédente (cahier 5.3).
 * L'anti-rejeu (jeton déjà utilisé) et l'appareil révoqué se vérifient au scan (lot 6).
 */
export function verifierJeton(jeton: JetonLu, secret: string, versionGraine: number, maintenantMs: number): "ok" | "faux" | "perime" {
  if (!estAuthentique(jeton, secret, versionGraine)) return "faux";
  const age = fenetreDe(maintenantMs) - jeton.fenetre;
  return age === 0 || age === 1 ? "ok" : "perime";
}

import type { Creneau } from "@prisma/client";
import { z } from "zod";
import { telephoneSenegal } from "@/lib/telephone";

/**
 * Profil du restaurant (F-47). Format de Restaurant.horaires : pour chaque créneau, une heure de début, une
 * heure de fin et les jours servis (1 = lundi … 7 = dimanche), ou null si le créneau n'est pas servi.
 * Format de Restaurant.couleurs : { principale, secondaire } en #RRGGBB, pour les visuels du menu du jour.
 */
export const CRENEAUX = ["MIDI", "SOIR"] as const satisfies readonly Creneau[];
export const JOURS = [1, 2, 3, 4, 5, 6, 7] as const;

const heure = z.string({ error: "heures" }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "heures" });
const service = z.object({ debut: heure, fin: heure, jours: z.array(z.number().int().min(1).max(7)).min(1, { error: "jours" }) });
const horaires = z.object({ MIDI: service.nullable(), SOIR: service.nullable() });
const couleur = z.string({ error: "couleurs" }).regex(/^#[0-9a-f]{6}$/i, { error: "couleurs" });
const couleurs = z.object({ principale: couleur, secondaire: couleur });

export type Horaires = z.infer<typeof horaires>;
export type Couleurs = z.infer<typeof couleurs>;

/** Point de départ du formulaire tant que rien n'est enregistré. */
export const HORAIRES_PROPOSES = {
  MIDI: { debut: "12:00", fin: "15:00", jours: [...JOURS] as number[] },
  SOIR: { debut: "19:00", fin: "22:30", jours: [...JOURS] as number[] },
};
export const COULEURS_PROPOSEES: Couleurs = { principale: "#12392e", secondaire: "#f2a93b" };

/** Lit les colonnes Json de la base ; null si rien n'est enregistré ou si le format est inconnu. */
export const lireHoraires = (json: unknown): Horaires | null => horaires.safeParse(json).data ?? null;
export const lireCouleurs = (json: unknown): Couleurs | null => couleurs.safeParse(json).data ?? null;

/** Formulaire du profil. Les messages sont des clés de messages/fr.json › reglages.erreurs. */
export const schemaProfil = z
  .object({
    nom: z.string({ error: "nom" }).trim().min(2, { error: "nom" }).max(80, { error: "nom" }),
    adresse: z
      .string()
      .trim()
      .max(160, { error: "adresse" })
      .nullish()
      .transform((v) => v || null),
    /** Montré à tous sur la page publique. Vide : aucun bouton WhatsApp. */
    whatsapp: z
      .string()
      .trim()
      .nullish()
      .transform((v, ctx) => {
        if (!v) return null;
        const numero = telephoneSenegal.safeParse(v);
        if (numero.success) return numero.data;
        ctx.addIssue({ code: "custom", message: "whatsapp" });
        return z.NEVER;
      }),
    couleurs,
    horaires,
  })
  .superRefine(({ horaires: { MIDI, SOIR } }, ctx) => {
    const refuser = (creneau: Creneau, message: string) => ctx.addIssue({ code: "custom", path: ["horaires", creneau], message });
    if (!MIDI && !SOIR) refuser("MIDI", "aucunService");
    // Les heures « HH:MM » se comparent comme du texte.
    if (MIDI && MIDI.fin <= MIDI.debut) refuser("MIDI", "ordre");
    if (SOIR && SOIR.fin <= SOIR.debut) refuser("SOIR", "ordre");
    // Le scanner devra savoir si l'on est à midi ou le soir : les deux services ne se chevauchent pas.
    if (MIDI && SOIR && SOIR.debut < MIDI.fin) refuser("SOIR", "chevauche");
  });

/** Assemble les champs du formulaire (« MIDI-debut », « MIDI-jours »…) avant la validation. */
export function lireFormulaire(donnees: FormData) {
  const lireService = (c: Creneau) =>
    donnees.get(`${c}-servi`) === "on" ? { debut: donnees.get(`${c}-debut`), fin: donnees.get(`${c}-fin`), jours: donnees.getAll(`${c}-jours`).map(Number) } : null;
  return {
    nom: donnees.get("nom"),
    adresse: donnees.get("adresse"),
    whatsapp: donnees.get("whatsapp"),
    couleurs: { principale: donnees.get("principale"), secondaire: donnees.get("secondaire") },
    horaires: { MIDI: lireService("MIDI"), SOIR: lireService("SOIR") },
  };
}

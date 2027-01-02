import type { Creneau } from "@prisma/client";
import { z } from "zod";
import { ajouterJours, ecartJours, jour, memeJour } from "@/lib/dates";

/** Ce que reçoit le téléphone (lu par app/sw.ts). `page` : adresse de Fadidi ouverte par la notification. */
export type MessagePush = { titre: string; corps: string; page: string; /** Une nouvelle notification du même sujet remplace l'ancienne. */ sujet: string };

/**
 * Services de notification des navigateurs. L'adresse vient du téléphone et notre serveur y écrit : toute autre
 * adresse est refusée, sinon on pourrait lui faire appeler n'importe quel site.
 */
const SERVICES = [/^fcm\.googleapis\.com$/, /^(?:[\w-]+\.)*push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^(?:[\w-]+\.)+notify\.windows\.com$/];

export function estServicePush(adresse: string): boolean {
  if (!URL.canParse(adresse)) return false;
  const { protocol, hostname, port, username } = new URL(adresse);
  return protocol === "https:" && port === "" && username === "" && SERVICES.some((s) => s.test(hostname));
}

const cle = z.string().regex(/^[\w-]{16,200}={0,2}$/);
export const schemaPush = z.object({ endpoint: z.string().max(1000).refine(estServicePush), keys: z.object({ p256dh: cle, auth: cle }) });

/** Prévenir trois jours avant la fin, puis la veille. */
const JOURS_AVANT_FIN = [3, 1];

type Abonnement = { dateFin: Date; repasRestants: number | null };

/** Jours restants s'il faut prévenir aujourd'hui, sinon null. Inutile si tout est mangé ou si la suite est déjà payée. */
export function rappelDeFin(a: Abonnement, autres: { dateFin: Date }[], aujourdhui: Date): number | null {
  const jours = ecartJours(aujourdhui, a.dateFin);
  if (!JOURS_AVANT_FIN.includes(jours) || a.repasRestants === 0) return null;
  return autres.some((b) => b.dateFin > a.dateFin) ? null : jours;
}

/** À partir de ce nombre de repas restants, la notification du repas invite à renouveler. */
export const REPAS_BIENTOT_FINIS = 3;
export const nuanceRepas = (restants: number | null) => (restants === null ? "illimite" : restants === 0 ? "dernier" : restants <= REPAS_BIENTOT_FINIS ? "bientot" : "normal");

/** Services du jour sans menu, parmi ceux que le restaurant publie d'habitude. `menus` : les récents et ceux du jour. */
export function menusManquants(services: Creneau[], menus: { jour: Date; creneau: Creneau }[], aujourdhui: Date): Creneau[] {
  return services.filter((c) => {
    const siens = menus.filter((m) => m.creneau === c);
    return siens.length > 0 && !siens.some((m) => memeJour(m.jour, aujourdhui));
  });
}

/** Le bilan part à 23 h, mais Vercel peut avoir du retard : après minuit, il reste celui de la veille. */
export const jourDuBilan = (maintenant: Date) => (maintenant.getUTCHours() < 12 ? ajouterJours(maintenant, -1) : jour(maintenant));

/** Le service est-il fini ? `fin` : « 15:00 », heure de Dakar. */
export const serviceTermine = (jourDuService: Date, fin: string, maintenant: Date) => memeJour(jourDuService, maintenant) && maintenant.toISOString().slice(11, 16) >= fin;

/** Une notification est courte : quatre plats nommés, les autres comptés. */
export const PLATS_NOMMES = 4;
export const resumerPlats = (plats: string[]) => ({ noms: plats.slice(0, PLATS_NOMMES), autres: Math.max(0, plats.length - PLATS_NOMMES) });

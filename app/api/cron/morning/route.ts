import { lancerTache } from "@/lib/cron";
import { aujourdhui } from "@/lib/dates";
import { envoyerMatin } from "@/lib/notifications/gerants";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Notifications des gérants, le matin (8 h à Dakar) : abonnements qui finissent, menu pas prêt. */
export const GET = (requete: Request) => lancerTache(requete, () => envoyerMatin(aujourdhui()));

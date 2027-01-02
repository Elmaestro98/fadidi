import { lancerTache } from "@/lib/cron";
import { envoyerBilans } from "@/lib/notifications/gerants";
import { jourDuBilan } from "@/lib/notifications/regles";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Bilan du jour des gérants, après le service (23 h à Dakar). */
export const GET = (requete: Request) => lancerTache(requete, () => envoyerBilans(jourDuBilan(new Date())));

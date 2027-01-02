import { lancerTache } from "@/lib/cron";
import { aujourdhui } from "@/lib/dates";
import { envoyerRappels } from "@/lib/notifications/rappels";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Rappels des clients (17 h à Dakar, voir vercel.json) : fins d'abonnement, fermetures du lendemain, début du Ramadan. */
export const GET = (requete: Request) => lancerTache(requete, () => envoyerRappels(aujourdhui()));

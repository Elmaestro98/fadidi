import { MoonStar } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Creneau } from "@prisma/client";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { formaterJour } from "@/lib/format";
import { lirePeriodeOuverte } from "@/lib/ramadan/service";
import { Carte } from "@/components/ui/carte";

/** Les clients sont prévenus à partir de ce nombre de jours avant le début. */
const JOURS_AVANT = 14;

/** Ce que le Ramadan change pour ce client, selon son abonnement (F-53). Rien hors période ou sans abonnement. */
export async function CarteRamadan({ restaurantId, creneaux }: { restaurantId: string; creneaux: Creneau[] }) {
  if (creneaux.length === 0) return null;
  const periode = await lirePeriodeOuverte(restaurantId);
  const auj = aujourdhui();
  if (!periode || periode.dateDebut > ajouterJours(auj, JOURS_AVANT)) return null;
  const t = await getTranslations("accueilClient.ramadan");
  const { MIDI, SOIR } = periode.horaires;
  const genre = !creneaux.includes("MIDI") ? "diner" : creneaux.includes("SOIR") ? "lesDeux" : "repas";
  return (
    <Carte as="section" ton="attenue" className="flex items-start gap-3">
      <MoonStar aria-hidden size={22} className="mt-0.5 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="font-titre font-semibold">{t("titre", { debut: formaterJour(periode.dateDebut), fin: formaterJour(periode.dateFin) })}</h2>
        <p>{t(`${MIDI || genre === "diner" ? "ouvert" : "soirSeul"}.${genre}`)}</p>
        <p className="font-semibold">
          {[MIDI && genre !== "diner" && t("midi", MIDI), t("soir", SOIR)].filter(Boolean).join(" · ")}
        </p>
        <p className="text-petit">{t(periode.dateDebut > auj ? "aConfirmer" : "inchange")}</p>
      </div>
    </Carte>
  );
}

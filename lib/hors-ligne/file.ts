import Dexie, { type EntityTable } from "dexie";
import { FILE_MAX } from "@/lib/scan/differe";
import type { MotifRefus } from "@/lib/scan/types";

/*
 * File des scans sans réseau, gardée dans IndexedDB : elle survit à la fermeture de la page et du téléphone.
 * Seule donnée de restaurant stockée dans un navigateur (CLAUDE.md). Aucun nom n'est enregistré avant la
 * réponse du serveur.
 */

export type ScanGarde = {
  /** « appareil:fenêtre », comme Repas.jetonQr : le même code n'entre qu'une fois. */
  cle: string;
  code: string;
  appareilId: string;
  /** Serveur qui a scanné : un collègue connecté sur ce téléphone n'envoie pas les scans d'un autre. */
  utilisateurId: string;
  restaurantId: string;
  scanneLe: number;
  /** « deja » : le repas était déjà enregistré, par exemple si la réponse s'était perdue. */
  etat: "attente" | "valide" | "deja" | "refuse";
  nom?: string;
  motif?: MotifRefus;
  quand?: string;
};

type Base = Dexie & { scans: EntityTable<ScanGarde, "cle"> };
let base: Base | null = null;

function ouvrir(): Base {
  if (!base) {
    base = new Dexie("fadidi") as Base;
    base.version(1).stores({ scans: "cle, utilisateurId" });
  }
  return base;
}

/** Une réponse reçue n'a plus d'intérêt le lendemain, et contient un nom : on ne la garde pas. */
const GARDE_FINIS_MS = 24 * 60 * 60_000;

export async function lireFile(utilisateurId: string, restaurantId: string): Promise<ScanGarde[]> {
  const { scans } = ouvrir();
  await scans.filter((s) => s.etat !== "attente" && Date.now() - s.scanneLe > GARDE_FINIS_MS).delete();
  const lignes = await scans.where({ utilisateurId }).toArray();
  return lignes.filter((s) => s.restaurantId === restaurantId).sort((a, b) => a.scanneLe - b.scanneLe);
}

/** Garde un scan. « doublon » : ce code est déjà dans la file ; « pleine » : 200 scans attendent déjà. */
export async function garder(scan: ScanGarde): Promise<"ok" | "doublon" | "pleine"> {
  const { scans } = ouvrir();
  return ouvrir().transaction("rw", scans, async () => {
    if (await scans.get(scan.cle)) return "doublon";
    if ((await scans.filter((s) => s.etat === "attente").count()) >= FILE_MAX) return "pleine";
    await scans.add(scan);
    return "ok";
  });
}

export async function terminer(cle: string, resultat: Pick<ScanGarde, "etat" | "nom" | "motif" | "quand">) {
  await ouvrir().scans.update(cle, resultat);
}

/** Retire de l'écran les scans qui ont eu leur réponse. Ceux en attente restent toujours. */
export async function oublierFinis(utilisateurId: string) {
  await ouvrir().scans.where({ utilisateurId }).and((s) => s.etat !== "attente").delete();
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { ajouterJours } from "@/lib/dates";
import { limitePassee, lireLimites, LIMITES_PROPOSEES, refusChoix, type AbonnementChoix, type SituationChoix } from "@/lib/menu/choix";

const auj = new Date("2026-12-31T00:00:00Z");
const demain = ajouterJours(auj, 1);
const a8h = new Date("2026-12-31T08:00:00Z");
const abo = (a: Partial<AbonnementChoix> = {}): AbonnementChoix => ({ statut: "ACTIF", dateDebut: ajouterJours(auj, -5), dateFin: ajouterJours(auj, 20), creneaux: ["MIDI", "SOIR"], maxParJour: 1, repasRestants: 10, ...a });
const situation = (s: Partial<SituationChoix> = {}): SituationChoix => ({ abonnements: [abo()], choix: [], servis: [], aujourdhui: auj, ...s });
const refus = (s: SituationChoix, jour = auj, creneau: "MIDI" | "SOIR" = "MIDI", maintenant = a8h) => refusChoix({ jour, creneau }, s, LIMITES_PROPOSEES, maintenant);

test("heure limite, le jour même seulement", () => {
  assert.equal(limitePassee(auj, "MIDI", LIMITES_PROPOSEES, new Date("2026-12-31T09:59:59Z")), false);
  assert.equal(limitePassee(auj, "MIDI", LIMITES_PROPOSEES, new Date("2026-12-31T10:00:00Z")), true);
  assert.equal(limitePassee(demain, "MIDI", LIMITES_PROPOSEES, new Date("2026-12-31T23:00:00Z")), false);
  assert.deepEqual(lireLimites({ MIDI: "25:00", SOIR: "16:00" }), LIMITES_PROPOSEES);
  assert.equal(refus(situation(), auj, "MIDI", new Date("2026-12-31T11:00:00Z")), "tropTard");
});

test("l'abonnement doit couvrir le jour et le service", () => {
  assert.equal(refus(situation()), null);
  assert.equal(refus(situation({ abonnements: [] })), "abonnement");
  assert.equal(refus(situation({ abonnements: [abo({ dateFin: auj })] }), demain), "abonnement");
  assert.equal(refus(situation({ abonnements: [abo({ statut: "EPUISE", repasRestants: 0 })] })), "abonnement");
  assert.equal(refus(situation({ abonnements: [abo({ creneaux: ["MIDI"] })] }), auj, "SOIR"), "creneau");
  assert.equal(refus(situation({ abonnements: [abo({ repasRestants: 0 })] })), "epuise");
});

test("pas de choix pendant une pause, mais avant et après oui", () => {
  const s = situation({ abonnements: [abo({ pauses: [{ dateDebut: demain, dateFin: demain }] })] });
  assert.equal(refus(s), null);
  assert.equal(refus(s, demain), "pause");
  assert.equal(refus(s, ajouterJours(auj, 2)), null);
});

test("renouvellement payé : utilisable si l'ancien abonnement est épuisé", () => {
  const suivant = abo({ dateDebut: ajouterJours(auj, 6), dateFin: ajouterJours(auj, 60) });
  assert.equal(refus(situation({ abonnements: [abo({ statut: "EPUISE", repasRestants: 0 }), suivant] })), null);
});

test("maximum par jour : autre service choisi ou déjà servi", () => {
  assert.equal(refus(situation({ choix: [{ jour: auj, creneau: "MIDI" }] }), auj, "SOIR"), "maxParJour");
  assert.equal(refus(situation({ servis: ["MIDI"] }), auj, "SOIR"), "maxParJour");
  assert.equal(refus(situation({ servis: ["MIDI"] })), "dejaServi");
  // Choisi puis servi : un seul repas, il en reste un sur deux.
  assert.equal(refus(situation({ abonnements: [abo({ maxParJour: 2 })], choix: [{ jour: auj, creneau: "MIDI" }], servis: ["MIDI"] }), auj, "SOIR"), null);
  // Changer d'avis sur le même service reste possible.
  assert.equal(refus(situation({ choix: [{ jour: auj, creneau: "MIDI" }] })), null);
});

test("pas plus de choix que de repas restants, sauf en illimité", () => {
  const choix = [{ jour: auj, creneau: "MIDI" as const }];
  assert.equal(refus(situation({ abonnements: [abo({ repasRestants: 1 })], choix }), demain), "repasRestants");
  assert.equal(refus(situation({ abonnements: [abo({ repasRestants: 2 })], choix }), demain), null);
  assert.equal(refus(situation({ abonnements: [abo({ repasRestants: null })], choix }), demain), null);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { estServi, lireJourMenu, PLATS_MAX, schemaMenu, schemaPlat } from "@/lib/menu/validation";

const auj = new Date("2026-12-31T00:00:00Z");

test("jour du menu : d'aujourd'hui à 7 jours", () => {
  assert.equal(lireJourMenu("2026-12-31", auj)?.getTime(), auj.getTime());
  assert.notEqual(lireJourMenu("2027-01-07", auj), null);
  for (const refuse of ["2026-12-30", "2027-01-08", "2027-02-31", "demain", undefined, ["2026-12-31"]]) assert.equal(lireJourMenu(refuse, auj), null);
});

test("plat : nom obligatoire, description vide gardée à null", () => {
  assert.deepEqual(schemaPlat.parse({ nom: "  Yassa poulet ", description: " " }), { nom: "Yassa poulet", description: null });
  assert.equal(schemaPlat.safeParse({ nom: "Y" }).success, false);
  assert.equal(schemaPlat.safeParse({ nom: "Yassa", description: "x".repeat(121) }).success, false);
});

test("menu : doublons retirés, nombre de plats limité", () => {
  assert.deepEqual(schemaMenu.parse({ creneau: "MIDI", platIds: ["a", "b", "a"] }).platIds, ["a", "b"]);
  assert.equal(schemaMenu.safeParse({ creneau: "MIDI", platIds: Array.from({ length: PLATS_MAX + 1 }, (_, i) => `p${i}`) }).success, false);
  assert.equal(schemaMenu.safeParse({ creneau: "NDOGOU", platIds: [] }).success, false);
});

test("service assuré selon les horaires du restaurant", () => {
  // Le 31 décembre 2026 est un jeudi (4).
  const horaires = { MIDI: { debut: "12:00", fin: "15:00", jours: [4] }, SOIR: null };
  assert.equal(estServi(horaires, "MIDI", auj), true);
  assert.equal(estServi(horaires, "MIDI", new Date("2027-01-01T00:00:00Z")), false);
  assert.equal(estServi(horaires, "SOIR", auj), false);
  assert.equal(estServi(null, "SOIR", auj), true);
});

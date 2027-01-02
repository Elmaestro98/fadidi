import assert from "node:assert/strict";
import { test } from "node:test";
import { schemaReprise, verifierReprise } from "./reprise-validation";

const saisie = { nom: "Awa Diop", telephone: "77 654 32 10", formuleId: "f1", nombreRepas: "20", repasRestants: "12", prixFcfa: "25 000", montantPaye: "10 000", dateDebut: "2027-01-01", dateFin: "2027-01-30", moyen: "AUTRE" };
const auj = new Date("2027-01-10T00:00:00Z");

test("reprise : une ligne du cahier est lue et normalisée", () => {
  const r = schemaReprise.parse(saisie);
  assert.equal(r.prixFcfa, 25_000);
  assert.equal(r.repasRestants, 12);
  assert.equal(r.dateFin.toISOString(), "2027-01-30T00:00:00.000Z");
  assert.deepEqual(verifierReprise(r, false, auj), []);
});

test("reprise : les valeurs fausses sont signalées une par une", () => {
  const r = schemaReprise.safeParse({ ...saisie, repasRestants: "0", prixFcfa: "12,5", dateDebut: "2027-02-31" });
  assert.deepEqual(new Set(r.error?.issues.map((i) => i.path[0])), new Set(["repasRestants", "prixFcfa", "dateDebut"]));
});

test("reprise : dates et repas cohérents", () => {
  const r = schemaReprise.parse(saisie);
  assert.deepEqual(verifierReprise({ ...r, repasRestants: 21 }, false, auj), ["repasRestants"], "plus de repas restants que vendus");
  assert.deepEqual(verifierReprise({ ...r, dateDebut: new Date("2027-01-11T00:00:00Z") }, false, auj), ["dateDebut"], "pas encore commencé");
  assert.deepEqual(verifierReprise({ ...r, dateFin: new Date("2027-01-09T00:00:00Z") }, false, auj), ["dateFin"], "déjà fini");
  assert.deepEqual(verifierReprise({ ...r, montantPaye: 30_000 }, false, auj), ["montantPaye"], "payé plus que le prix");
  assert.deepEqual(verifierReprise({ ...r, dateFin: auj }, false, auj), [], "dernier jour");
  assert.deepEqual(verifierReprise({ ...r, nombreRepas: undefined, repasRestants: undefined }, false, auj), ["nombreRepas", "repasRestants"]);
  assert.deepEqual(verifierReprise({ ...r, nombreRepas: undefined, repasRestants: undefined }, true, auj), [], "formule illimitée");
});

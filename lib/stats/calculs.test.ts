import assert from "node:assert/strict";
import { test } from "node:test";
import { comparerHeures, moyenneParJourSemaine, moyenneParJourServi, resumerPaiements, serieParJour, tendanceSemaine } from "@/lib/stats/calculs";

const J = (s: string) => new Date(`${s}T00:00:00Z`);
const stat = (j: string, repas: number) => ({ jour: J(j), repas, encaisse: repas * 1000, ventes: 1 });

test("série : un jour sans ligne vaut 0, début et fin compris", () => {
  const s = serieParJour(J("2026-12-30"), J("2027-01-02"), [stat("2026-12-31", 4), stat("2027-01-02", 7)]);
  assert.deepEqual(s.map((x) => x.repas), [0, 4, 0, 7]);
  assert.deepEqual(s.map((x) => x.encaisse), [0, 4000, 0, 7000]);
});

test("moyenne : les jours sans repas ne comptent pas", () => {
  assert.equal(moyenneParJourServi(serieParJour(J("2027-01-01"), J("2027-01-04"), [stat("2027-01-01", 10), stat("2027-01-03", 21)])), 16);
  assert.equal(moyenneParJourServi([]), null);
});

test("jours de la semaine : lundi en premier, dimanche en dernier", () => {
  // Le 4 et le 11 janvier 2027 sont des lundis, le 10 un dimanche.
  const s = moyenneParJourSemaine([stat("2027-01-04", 10), stat("2027-01-11", 20), stat("2027-01-10", 5)]);
  assert.deepEqual(s.map((x) => x.repas), [15, 0, 0, 0, 0, 0, 5]);
});

test("heures : aujourd'hui contre l'habitude, sans trou", () => {
  const h = comparerHeures([{ heure: 14, repas: 3 }], [{ heure: 12, repas: 25 }], 10);
  assert.deepEqual(h, [
    { heure: 12, aujourdhui: 0, habitude: 2.5 },
    { heure: 13, aujourdhui: 0, habitude: 0 },
    { heure: 14, aujourdhui: 3, habitude: 0 },
  ]);
  assert.deepEqual(comparerHeures([], [], 0), []);
});

test("tendance : semaine finie contre la précédente", () => {
  assert.equal(tendanceSemaine([...Array(7).fill(10), ...Array(7).fill(12)]), 20);
  assert.equal(tendanceSemaine([...Array(7).fill(0), ...Array(7).fill(12)]), null);
});

test("encaissements : remboursements déduits par moyen", () => {
  const r = resumerPaiements([
    { moyen: "ESPECES", nature: "ENCAISSEMENT", montant: 50_000 },
    { moyen: "WAVE", nature: "ENCAISSEMENT", montant: 25_000 },
    { moyen: "WAVE", nature: "REMBOURSEMENT", montant: 20_000 },
  ]);
  assert.equal(r.total, 55_000);
  assert.equal(r.rembourse, 20_000);
  assert.equal(r.parMoyen.get("WAVE"), 5_000);
});

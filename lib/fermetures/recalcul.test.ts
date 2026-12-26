import assert from "node:assert/strict";
import { test } from "node:test";
import type { FermetureCalcul } from "@/lib/fermetures/calcul";
import { fetesAVenir } from "@/lib/fermetures/fetes";
import { recalculer, type AbonnementARecalculer } from "@/lib/fermetures/recalcul";
import { schemaFermeture } from "@/lib/fermetures/validation";

const J = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const auj = J("2026-12-26");
const ferme = (debut: string, fin: string, creneaux: FermetureCalcul["creneaux"] = ["MIDI", "SOIR"]): FermetureCalcul => ({ id: debut, dateDebut: J(debut), dateFin: J(fin), creneaux });
const abo = (id: string, debut: string, fin: string, dureeJours: number, plus: Partial<AbonnementARecalculer> = {}): AbonnementARecalculer => ({
  id, clientId: "awa", dateDebut: J(debut), dateFin: J(fin), dureeJours, creneaux: ["MIDI"], ...plus,
});
const resume = (c: ReturnType<typeof recalculer>) => c.map((x) => [x.id, iso(x.nouveauDebut), iso(x.nouvelleFin), x.jours]);

const a = abo("a", "2026-12-20", "2027-01-08", 20);
const trois = ferme("2026-12-30", "2027-01-01");

test("trois jours fermés prolongent de trois jours, et l'annulation les reprend", () => {
  assert.deepEqual(resume(recalculer([a], [], [trois], auj)), [["a", "2026-12-20", "2027-01-11", 3]]);
  const prolonge = { ...a, dateFin: J("2027-01-11") };
  assert.deepEqual(resume(recalculer([prolonge], [trois], [], auj)), [["a", "2026-12-20", "2027-01-08", -3]]);
});

test("un créneau que l'abonnement n'a pas, ou un jour hors période, ne change rien", () => {
  assert.deepEqual(recalculer([a], [], [ferme("2026-12-30", "2026-12-30", ["SOIR"])], auj), []);
  assert.deepEqual(recalculer([a], [], [ferme("2027-02-01", "2027-02-01")], auj), []);
});

test("une prolongation qui atteint une autre fermeture en tient compte", () => {
  const plusTard = ferme("2027-01-09", "2027-01-09");
  assert.deepEqual(resume(recalculer([a], [plusTard], [plusTard, ferme("2026-12-30", "2026-12-30")], auj)), [["a", "2026-12-20", "2027-01-10", 2]]);
});

test("le renouvellement qui suit est décalé sans perdre de jour, puis remis en place", () => {
  const suite = abo("b", "2027-01-09", "2027-01-18", 10);
  const change = recalculer([suite, a], [], [trois], auj);
  assert.deepEqual(resume(change), [["a", "2026-12-20", "2027-01-11", 3], ["b", "2027-01-12", "2027-01-21", 3]]);
  const apres = [{ ...a, dateFin: J("2027-01-11") }, { ...suite, dateDebut: J("2027-01-12"), dateFin: J("2027-01-21") }];
  assert.deepEqual(resume(recalculer(apres, [trois], [], auj)), [["a", "2026-12-20", "2027-01-08", -3], ["b", "2027-01-09", "2027-01-18", -3]]);
});

test("un abonnement déjà commencé, ou d'un autre client, n'est pas décalé", () => {
  const autre = abo("b", "2027-01-09", "2027-01-18", 10, { clientId: "moussa" });
  assert.deepEqual(recalculer([a, autre], [], [trois], auj).map((c) => c.id), ["a"]);
  assert.deepEqual(recalculer([a, { ...autre, clientId: "awa" }], [], [trois], J("2027-01-09")).map((c) => c.id), ["a"]);
});

test("une date corrigée à la main en base est respectée : seule la différence est appliquée", () => {
  const offert = { ...a, dateFin: J("2027-01-10") };
  assert.deepEqual(resume(recalculer([offert], [], [trois], auj)), [["a", "2026-12-20", "2027-01-13", 3]]);
});

test("les fêtes de 2027 tombent aux bonnes périodes", () => {
  const fetes = new Map(fetesAVenir(auj).map((f) => [f.nom, iso(f.date)]));
  assert.equal(fetes.size, 9);
  assert.equal(fetes.get("Fête de l'Indépendance"), "2027-04-04");
  // Ramadan attendu vers le 8 février 2027 (cahier) : Korité un mois plus tard.
  assert.match(fetes.get("Korité")!, /^2027-03-(09|10|11)$/);
  assert.match(fetes.get("Tabaski")!, /^2027-05-1[5-8]$/);
  assert.match(fetes.get("Grand Magal de Touba")!, /^2027-07-2/);
});

test("saisie : 7 jours après coup au plus, dates réelles et dans l'ordre", () => {
  const base = { dateDebut: "2026-12-31", dateFin: "2026-12-31", portee: "JOURNEE", motif: "TRAVAUX", precision: " " };
  const erreurs = (v: object, debut?: Date) => schemaFermeture(auj, debut).safeParse({ ...base, ...v }).error?.issues.map((i) => i.message) ?? [];
  assert.deepEqual(erreurs({}), []);
  assert.deepEqual(erreurs({ dateDebut: "2026-12-19" }), []);
  assert.deepEqual(erreurs({ dateDebut: "2026-12-18" }), ["tropTard"]);
  assert.deepEqual(erreurs({ dateDebut: "2026-12-18" }, J("2026-12-18")), []);
  assert.deepEqual(erreurs({ dateFin: "2026-12-30" }), ["ordre"]);
  assert.deepEqual(erreurs({ dateFin: "2027-02-31" }), ["dateFin"]);
  assert.deepEqual(erreurs({ dateFin: "2027-12-31" }), ["tropLong"]);
  assert.deepEqual(schemaFermeture(auj).parse({ ...base, portee: "MIDI" }).creneaux, ["MIDI"]);
});

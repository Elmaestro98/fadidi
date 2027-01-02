import assert from "node:assert/strict";
import { test } from "node:test";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { debutPropose, doitPayer, etatFacturation, finPeriode, schemaPaiementSaas } from "@/lib/admin/facturation";

const j = (texte: string) => new Date(`${texte}T00:00:00Z`);
const auj = j("2026-12-31");
const r = (essai: string | null, paye: string | null) => ({ essaiJusquau: essai ? j(essai) : null, payeJusquau: paye ? j(paye) : null });

test("fin d'une période en mois", () => {
  const cas = [["2027-01-01", 1, "2027-01-31"], ["2027-01-15", 1, "2027-02-14"], ["2027-01-31", 1, "2027-02-28"], ["2028-01-31", 1, "2028-02-29"], ["2026-12-15", 3, "2027-03-14"], ["2027-01-01", 12, "2027-12-31"]] as const;
  for (const [debut, mois, fin] of cas) assert.equal(ecrireJour(finPeriode(j(debut), mois)), fin, debut);
});

test("état : essai, à jour, bientôt, retard", () => {
  const etat = (...a: Parameters<typeof r>) => etatFacturation(r(...a), auj);
  assert.deepEqual(etat(null, null), { etat: "A_FIXER", jours: 0 });
  assert.deepEqual(etat("2027-01-12", null), { etat: "ESSAI", jours: 12 });
  assert.deepEqual(etat("2026-12-31", null), { etat: "ESSAI", jours: 0 }, "dernier jour inclus");
  assert.deepEqual(etat("2026-12-30", null), { etat: "ESSAI_FINI", jours: 1 });
  assert.equal(etat("2026-11-30", "2027-01-31").etat, "A_JOUR");
  assert.equal(etat("2026-11-30", "2027-01-03").etat, "BIENTOT");
  assert.deepEqual(etat("2026-11-30", "2026-12-21"), { etat: "RETARD", jours: 10 });
  assert.equal(etat("2027-02-28", "2026-12-01").etat, "ESSAI", "essai prolongé après un paiement");
});

test("seul un restaurant actif est à relancer", () => {
  assert.equal(doitPayer({ ...r(null, "2026-12-01"), statut: "ACTIF" }, auj), true);
  assert.equal(doitPayer({ ...r(null, "2026-12-01"), statut: "SUSPENDU" }, auj), false);
  assert.equal(doitPayer({ ...r(null, null), statut: "ACTIF" }, auj), false);
});

test("début proposé : à la suite, ou aujourd'hui après une interruption", () => {
  assert.equal(ecrireJour(debutPropose(r("2027-01-12", null), auj)), "2027-01-13");
  assert.equal(ecrireJour(debutPropose(r(null, "2026-12-01"), auj)), "2026-12-31");
});

test("saisie d'un paiement", () => {
  const jourJ = ecrireJour(aujourdhui());
  const saisie = { mois: "3", montant: "105 000", moyen: "WAVE", reference: " ", recuLe: jourJ, debut: jourJ };
  const v = schemaPaiementSaas.parse(saisie);
  assert.deepEqual([v.mois, v.montant, v.reference], [3, 105_000, null]);
  const faux = schemaPaiementSaas.safeParse({ ...saisie, mois: "13", montant: "0", recuLe: ecrireJour(ajouterJours(aujourdhui(), 1)) });
  assert.deepEqual(new Set(faux.error?.issues.map((i) => i.path[0])), new Set(["mois", "montant", "recuLe"]));
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { schemaCorrection } from "./correction-validation";
import { correspond } from "./recherche";
import { abonnementCourant, estCorrigeable, statutReel } from "./statut";

const j = (s: string) => new Date(`${s}T00:00:00Z`);
const auj = j("2026-12-26");

test("un abonnement ACTIF dont la date est passée est expiré, mais pas le dernier jour", () => {
  assert.equal(statutReel({ statut: "ACTIF", dateFin: j("2026-12-25") }, auj), "EXPIRE");
  assert.equal(statutReel({ statut: "ACTIF", dateFin: auj }, auj), "ACTIF");
  assert.equal(statutReel({ statut: "ANNULE", dateFin: j("2026-12-25") }, auj), "ANNULE");
});

test("l'abonnement courant est l'actif qui expire le plus tôt, sinon le dernier terminé", () => {
  const tard = { statut: "ACTIF", dateFin: j("2027-02-01") } as const;
  const tot = { statut: "ACTIF", dateFin: j("2027-01-05") } as const;
  const epuise = { statut: "EPUISE", dateFin: j("2026-12-30") } as const;
  const vieux = { statut: "ACTIF", dateFin: j("2026-11-01") } as const;
  assert.equal(abonnementCourant([tard, epuise, tot, vieux], auj), tot);
  assert.equal(abonnementCourant([vieux, epuise], auj), epuise);
  assert.equal(abonnementCourant([], auj), null);
});

test("on corrige un compteur actif ou épuisé, jamais un illimité, un expiré ou un annulé", () => {
  const fin = j("2027-01-05");
  assert.equal(estCorrigeable({ statut: "ACTIF", dateFin: fin, repasRestants: 3 }, auj), true);
  assert.equal(estCorrigeable({ statut: "EPUISE", dateFin: fin, repasRestants: 0 }, auj), true);
  assert.equal(estCorrigeable({ statut: "ACTIF", dateFin: fin, repasRestants: null }, auj), false);
  assert.equal(estCorrigeable({ statut: "ANNULE", dateFin: fin, repasRestants: 3 }, auj), false);
  assert.equal(estCorrigeable({ statut: "EPUISE", dateFin: j("2026-12-01"), repasRestants: 0 }, auj), false);
});

test("la recherche accepte noms sans accents et numéros sous toutes leurs formes", () => {
  const c = { nom: "Aïssatou Ba", telephone: "+221783091422", telephone2: null };
  for (const q of ["", "aissatou", "ba aiss", "78 309", "+221 78 309 14 22", "00221783091422", "1422"]) assert.equal(correspond(c, q), true, q);
  for (const q of ["awa", "77 309", "aissatou diop"]) assert.equal(correspond(c, q), false, q);
});

test("une correction exige un sens, un nombre de 1 à 30 et un motif", () => {
  assert.deepEqual(schemaCorrection.parse({ sens: "retirer", nombre: "2", motif: " Oubli de scan " }), { variation: -2, motif: "Oubli de scan" });
  assert.equal(schemaCorrection.parse({ sens: "rendre", nombre: "1", motif: "Erreur" }).variation, 1);
  for (const faux of [{ nombre: "0" }, { nombre: "31" }, { nombre: "1.5" }, { nombre: "-1" }, { motif: "  " }, { sens: "autre" }]) {
    assert.equal(schemaCorrection.safeParse({ sens: "rendre", nombre: "1", motif: "Erreur", ...faux }).success, false, JSON.stringify(faux));
  }
});

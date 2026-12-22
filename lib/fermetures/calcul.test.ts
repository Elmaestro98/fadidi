import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculerDateFin, type FermetureCalcul } from "@/lib/fermetures/calcul";

// Cas du cahier des charges, section 5.6. Lancer : npm test
const J = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const ferme = (id: string, debut: string, fin: string, creneaux: FermetureCalcul["creneaux"]): FermetureCalcul => ({
  id,
  dateDebut: J(debut),
  dateFin: J(fin),
  creneaux,
});

describe("calculerDateFin", () => {
  it("sans fermeture : début + durée − 1", () => {
    const r = calculerDateFin({ dateDebut: J("2027-01-01"), dureeJours: 20, creneaux: ["MIDI"], fermetures: [] });
    assert.equal(iso(r.dateFin), "2027-01-20");
    assert.equal(r.joursAjoutes, 0);
  });

  it("une journée fermée ajoute un jour", () => {
    const r = calculerDateFin({ dateDebut: J("2027-01-01"), dureeJours: 20, creneaux: ["MIDI"], fermetures: [ferme("a", "2027-01-05", "2027-01-05", ["MIDI", "SOIR"])] });
    assert.equal(iso(r.dateFin), "2027-01-21");
    assert.equal(r.joursParFermeture.get("a"), 1);
  });

  it("midi seul fermé : une formule midi et soir n'est pas prolongée", () => {
    const r = calculerDateFin({ dateDebut: J("2027-01-01"), dureeJours: 20, creneaux: ["MIDI", "SOIR"], fermetures: [ferme("a", "2027-01-05", "2027-01-05", ["MIDI"])] });
    assert.equal(iso(r.dateFin), "2027-01-20");
  });

  it("midi seul fermé : une formule midi est prolongée", () => {
    const r = calculerDateFin({ dateDebut: J("2027-01-01"), dureeJours: 20, creneaux: ["MIDI"], fermetures: [ferme("a", "2027-01-05", "2027-01-05", ["MIDI"])] });
    assert.equal(iso(r.dateFin), "2027-01-21");
  });

  it("midi et soir fermés par deux fermetures distinctes : un seul jour ajouté", () => {
    const r = calculerDateFin({
      dateDebut: J("2027-01-01"),
      dureeJours: 20,
      creneaux: ["MIDI", "SOIR"],
      fermetures: [ferme("a", "2027-01-05", "2027-01-05", ["MIDI"]), ferme("b", "2027-01-05", "2027-01-05", ["SOIR"])],
    });
    assert.equal(iso(r.dateFin), "2027-01-21");
    assert.equal(r.joursAjoutes, 1);
  });

  it("une fermeture qui tombe dans les jours ajoutés compte aussi", () => {
    const r = calculerDateFin({ dateDebut: J("2027-01-01"), dureeJours: 2, creneaux: ["MIDI"], fermetures: [ferme("a", "2027-01-02", "2027-01-03", ["MIDI", "SOIR"])] });
    assert.equal(iso(r.dateFin), "2027-01-04");
    assert.equal(r.joursAjoutes, 2);
  });

  it("une fermeture avant le début ne compte pas", () => {
    const r = calculerDateFin({ dateDebut: J("2027-01-10"), dureeJours: 5, creneaux: ["MIDI"], fermetures: [ferme("a", "2027-01-01", "2027-01-09", ["MIDI", "SOIR"])] });
    assert.equal(iso(r.dateFin), "2027-01-14");
  });

  it("passe correctement la fin du mois", () => {
    const r = calculerDateFin({ dateDebut: J("2027-01-25"), dureeJours: 10, creneaux: ["SOIR"], fermetures: [ferme("a", "2027-01-30", "2027-02-01", ["SOIR"])] });
    assert.equal(iso(r.dateFin), "2027-02-06");
    assert.equal(r.joursAjoutes, 3);
  });

  it("refuse une durée nulle ou non entière", () => {
    assert.throws(() => calculerDateFin({ dateDebut: J("2027-01-01"), dureeJours: 0, creneaux: ["MIDI"], fermetures: [] }));
    assert.throws(() => calculerDateFin({ dateDebut: J("2027-01-01"), dureeJours: 1.5, creneaux: ["MIDI"], fermetures: [] }));
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { creneauxRamadan, HORAIRES_RAMADAN, menusServis, platAServir, schemaPeriode } from "@/lib/ramadan/regles";
import { choisirAbonnement, creneauCourant } from "@/lib/scan/regles";

const jourJ = new Date("2027-02-01T00:00:00Z");
const saisie = { debut: "2027-02-08", fin: "2027-03-09", horaires: HORAIRES_RAMADAN };
const erreurs = (plus: object, debutActuel: Date | null = null, j = jourJ) =>
  schemaPeriode(debutActuel, j).safeParse({ ...saisie, ...plus }).error?.issues.map((i) => `${String(i.path[0])}:${i.message}`) ?? [];

test("un repas de midi se prend à midi ou le soir ; un dîner, le soir seulement", () => {
  assert.deepEqual(creneauxRamadan(["MIDI"]), ["MIDI", "SOIR"]);
  assert.deepEqual(creneauxRamadan(["SOIR"]), ["SOIR"]);
  assert.deepEqual(creneauxRamadan(["MIDI", "SOIR"]), ["MIDI", "SOIR"]);
});

test("le maximum par jour ne change pas", () => {
  const essayer = (maxParJour: number, prisAujourdhui: number) => {
    const abonnement = {
      id: "a", statut: "ACTIF" as const, dateDebut: jourJ, dateFin: new Date("2027-03-30T00:00:00Z"), creneaux: creneauxRamadan(["MIDI"]), maxParJour, repasRestants: 5, prisAujourdhui,
    };
    const d = choisirAbonnement({ abonnements: [abonnement], creneauxFermes: [], creneau: "SOIR", jourJ: new Date("2027-02-10T00:00:00Z") });
    return d.ok ? "ok" : d.motif;
  };
  assert.equal(essayer(1, 0), "ok", "il jeûne : son repas le soir");
  assert.equal(essayer(1, 1), "maxParJour", "déjà mangé à midi");
  assert.equal(essayer(2, 1), "ok", "repas et dîner le même soir");
});

test("plat montré au serveur le soir", () => {
  const repas = { creneau: "MIDI" as const, plat: "Yassa" };
  const diner = { creneau: "SOIR" as const, plat: "Couscous" };
  assert.equal(platAServir([repas], [], "SOIR"), "Yassa", "il jeûne : son repas, le soir");
  assert.equal(platAServir([repas], [], "MIDI"), "Yassa");
  assert.equal(platAServir([diner], [], "SOIR"), "Couscous");
  assert.equal(platAServir([repas, diner], [], "SOIR"), "Yassa", "les deux le soir : le repas d'abord");
  assert.equal(platAServir([repas, diner], ["SOIR"], "SOIR"), "Couscous", "puis le dîner");
  assert.equal(platAServir([repas, diner], ["MIDI"], "SOIR"), "Couscous", "repas déjà pris à midi");
  assert.equal(platAServir([diner], ["SOIR"], "SOIR"), null, "plat déjà servi");
  assert.equal(platAServir([], [], "SOIR"), null);
});

test("menus déjà servis", () => {
  assert.deepEqual(menusServis(["SOIR"], []), ["MIDI"]);
  assert.deepEqual(menusServis(["SOIR"], ["SOIR"]), ["SOIR"]);
  assert.deepEqual(menusServis(["SOIR", "SOIR"], ["MIDI"]), ["MIDI", "SOIR"]);
  assert.deepEqual(menusServis(["SOIR", "MIDI"], []), ["MIDI", "SOIR"]);
});

test("service en cours pendant le Ramadan", () => {
  const a = (heure: string) => new Date(`2027-02-10T${heure}:00Z`);
  assert.equal(creneauCourant(HORAIRES_RAMADAN, a("13:00")), "MIDI");
  assert.equal(creneauCourant(HORAIRES_RAMADAN, a("18:30")), "SOIR");
  assert.equal(creneauCourant({ ...HORAIRES_RAMADAN, MIDI: null }, a("12:00")), "SOIR");
});

test("dates de la période", () => {
  assert.deepEqual(erreurs({}), []);
  assert.deepEqual(erreurs({ debut: "2027-01-31", fin: "2027-02-20" }), ["debut:debutPasse"]);
  assert.deepEqual(erreurs({ fin: "2027-02-07" }), ["fin:ordreDates"]);
  assert.deepEqual(erreurs({ fin: "2027-04-09" }), ["fin:tropLong"]);
  // Période commencée : son début reste accepté, et la fin s'ajuste à l'annonce officielle.
  const debut = new Date("2027-02-08T00:00:00Z");
  assert.deepEqual(erreurs({ fin: "2027-03-08" }, debut, new Date("2027-03-08T00:00:00Z")), []);
  assert.deepEqual(erreurs({ fin: "2027-03-07" }, debut, new Date("2027-03-08T00:00:00Z")), ["fin:finPassee"]);
});

test("horaires cohérents", () => {
  assert.deepEqual(erreurs({ horaires: { ...HORAIRES_RAMADAN, MIDI: null } }), []);
  assert.deepEqual(erreurs({ horaires: { ...HORAIRES_RAMADAN, SOIR: { debut: "14:00", fin: "23:00" } } }), ["SOIR:chevauche"]);
  assert.deepEqual(erreurs({ horaires: { ...HORAIRES_RAMADAN, SOIR: { debut: "20:00", fin: "19:00" } } }), ["SOIR:ordre"]);
});

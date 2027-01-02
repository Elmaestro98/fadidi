import assert from "node:assert/strict";
import { test } from "node:test";
import { choisirAbonnement, creneauCourant, type AbonnementScan } from "@/lib/scan/regles";

const J = (s: string) => new Date(`${s}T00:00:00Z`);
const jourJ = J("2027-01-10");
const abo = (id: string, plus: Partial<AbonnementScan> = {}): AbonnementScan => ({
  id, statut: "ACTIF", dateDebut: J("2027-01-01"), dateFin: J("2027-02-01"), creneaux: ["MIDI"], maxParJour: 1, repasRestants: 5, prisAujourdhui: 0, ...plus,
});
function choisir(abonnements: AbonnementScan[], plus: Partial<Parameters<typeof choisirAbonnement>[0]> = {}) {
  const d = choisirAbonnement({ abonnements, creneauxFermes: [], creneau: "MIDI", jourJ, ...plus });
  return d.ok ? `${d.abonnement.id}${d.avancer ? " avancé" : ""}` : d.motif;
}

test("décompte l'abonnement qui expire le plus tôt", () => {
  assert.equal(choisir([abo("tard"), abo("tot", { dateFin: J("2027-01-10") })]), "tot");
});

test("refus : aucun, expiré, épuisé, annulé", () => {
  assert.equal(choisir([]), "aucun");
  assert.equal(choisir([abo("a", { statut: "ANNULE" })]), "aucun");
  assert.equal(choisir([abo("a", { dateFin: J("2027-01-09") })]), "expire");
  assert.equal(choisir([abo("a", { statut: "EPUISE", repasRestants: 0 })]), "epuise");
});

test("pause : refusée, sans démarrer le renouvellement ; un autre abonnement en cours sert quand même", () => {
  const enPause = abo("a", { pauses: [{ dateDebut: J("2027-01-08"), dateFin: jourJ }] });
  assert.equal(choisir([enPause]), "pause");
  assert.equal(choisir([enPause, abo("suite", { dateDebut: J("2027-02-02"), dateFin: J("2027-03-02") })]), "pause");
  assert.equal(choisir([enPause, abo("b")]), "b");
  assert.equal(choisir([enPause], { jourJ: J("2027-01-11") }), "a");
});

test("refus : fermé, mauvais créneau, maximum du jour", () => {
  assert.equal(choisir([abo("a")], { creneauxFermes: ["MIDI"] }), "ferme");
  assert.equal(choisir([abo("a")], { creneauxFermes: ["SOIR"] }), "a");
  assert.equal(choisir([abo("a")], { creneau: "SOIR" }), "creneau");
  assert.equal(choisir([abo("a", { prisAujourdhui: 1 })]), "maxParJour");
});

test("ordre du cahier : la fermeture passe avant le créneau et le maximum", () => {
  assert.equal(choisir([abo("a", { creneaux: ["SOIR"], prisAujourdhui: 1 })], { creneauxFermes: ["MIDI"] }), "ferme");
});

test("si le premier ne convient pas, le suivant est essayé", () => {
  const midi = abo("midi", { dateFin: J("2027-01-12") });
  assert.equal(choisir([midi, abo("deux", { creneaux: ["MIDI", "SOIR"] })], { creneau: "SOIR" }), "deux");
  assert.equal(choisir([{ ...midi, prisAujourdhui: 1 }, abo("illimite", { repasRestants: null })]), "illimite");
});

test("renouvellement payé : démarre dès que l'ancien est épuisé, pas avant", () => {
  const suite = abo("suite", { dateDebut: J("2027-02-02"), dateFin: J("2027-03-02") });
  assert.equal(choisir([abo("a"), suite]), "a");
  assert.equal(choisir([abo("a", { statut: "EPUISE", repasRestants: 0 }), suite]), "suite avancé");
  assert.equal(choisir([abo("a", { statut: "EPUISE", repasRestants: 0, prisAujourdhui: 1 }), suite]), "maxParJour");
});

test("midi ou soir selon les horaires du restaurant", () => {
  const h = (debut: string, fin: string, jours = [1, 2, 3, 4, 5, 6, 7]) => ({ debut, fin, jours });
  const horaires = { MIDI: h("12:00", "15:00"), SOIR: h("19:00", "22:00", [1, 2, 3, 4, 5, 6]) };
  const a = (heure: string, jour = "2027-01-11") => new Date(`${jour}T${heure}:00Z`);
  assert.equal(creneauCourant(horaires, a("16:59")), "MIDI");
  assert.equal(creneauCourant(horaires, a("17:00")), "SOIR");
  assert.equal(creneauCourant(horaires, a("20:00", "2027-01-10")), "MIDI", "dimanche : seul le midi est servi");
  assert.equal(creneauCourant({ MIDI: null, SOIR: h("19:00", "22:00") }, a("12:00")), "SOIR");
  assert.equal(creneauCourant(null, a("13:00")), "MIDI");
  assert.equal(creneauCourant(null, a("18:00")), "SOIR");
});

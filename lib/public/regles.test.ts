import assert from "node:assert/strict";
import { test } from "node:test";
import { lienLisible, lienPublic, lienWhatsapp, lireOuverture, meilleurPrix, prixParRepas, prochaineOuverture, servicesDuJour } from "@/lib/public/regles";

const horaires = { MIDI: { debut: "12:00", fin: "15:00", jours: [1, 2, 3, 4, 5] }, SOIR: { debut: "19:00", fin: "22:30" } };
const jeudi = new Date("2026-12-31T00:00:00Z");
const dimanche = new Date("2027-01-03T00:00:00Z");
const a = (heure: string) => new Date(`2026-12-31T${heure}:00Z`);

test("liens", () => {
  const lien = lienPublic("https://fadidi.test/", "chez-fatou", true);
  assert.equal(lien, "https://fadidi.test/r/chez-fatou?from=image");
  assert.equal(lienLisible(lien), "fadidi.test/r/chez-fatou");
  assert.equal(lienWhatsapp("+221771234567", "Bonjour & merci"), "https://wa.me/221771234567?text=Bonjour%20%26%20merci");
});

test("services du jour : jours servis et fermetures", () => {
  assert.deepEqual(servicesDuJour(horaires, jeudi, []).map((s) => s.creneau), ["MIDI", "SOIR"]);
  assert.deepEqual(servicesDuJour(horaires, dimanche, []).map((s) => s.creneau), ["SOIR"]);
  assert.deepEqual(servicesDuJour(horaires, jeudi, ["MIDI", "SOIR"]), []);
});

test("ouvert, bientôt, fermé", () => {
  const services = servicesDuJour(horaires, jeudi, []);
  assert.deepEqual(lireOuverture(services, a("11:59")), { etat: "bientot", heure: "12:00" });
  assert.deepEqual(lireOuverture(services, a("12:00")), { etat: "ouvert", heure: "15:00" });
  assert.deepEqual(lireOuverture(services, a("15:00")), { etat: "bientot", heure: "19:00" });
  assert.deepEqual(lireOuverture(services, a("22:30")), { etat: "ferme" });
  assert.deepEqual(lireOuverture([], a("12:00")), { etat: "ferme" });
});

test("prochaine ouverture : saute les jours fermés", () => {
  const midi = { MIDI: horaires.MIDI, SOIR: null };
  const vendredi = new Date("2027-01-01T00:00:00Z");
  assert.deepEqual(prochaineOuverture(midi, jeudi, () => []), { jour: vendredi, heure: "12:00" });
  // Vendredi fermé, puis le week-end : lundi.
  assert.deepEqual(prochaineOuverture(midi, jeudi, (j) => (j.getTime() === vendredi.getTime() ? ["MIDI"] : [])), { jour: new Date("2027-01-04T00:00:00Z"), heure: "12:00" });
  assert.equal(prochaineOuverture(midi, jeudi, () => ["MIDI", "SOIR"]), null);
});

test("prix d'un repas et meilleur prix", () => {
  const vingt = { id: "20", prixFcfa: 30_000, nombreRepas: 20 };
  const trente = { id: "30", prixFcfa: 40_000, nombreRepas: 30 };
  const illimite = { id: "mois", prixFcfa: 50_000, nombreRepas: null };
  assert.deepEqual(prixParRepas(vingt), { montant: 1500, exact: true });
  assert.deepEqual(prixParRepas(trente), { montant: 1333, exact: false });
  assert.equal(prixParRepas(illimite), null);
  assert.equal(meilleurPrix([vingt, trente, illimite]), "30");
  assert.equal(meilleurPrix([vingt, illimite]), null, "rien à comparer");
  assert.equal(meilleurPrix([vingt, { ...vingt, id: "autre" }]), null, "égalité");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { actionPause, schemaPause } from "@/lib/abonnements/pause-regles";
import { abonnementCourant, statutReel } from "@/lib/abonnements/statut";
import { calculerDateFin } from "@/lib/fermetures/calcul";
import { recalculer } from "@/lib/fermetures/recalcul";

const J = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const auj = J("2027-01-10");
const pause = { dateDebut: J("2027-01-10"), dateFin: J("2027-01-14") };
const base = { dateDebut: J("2027-01-01"), dureeJours: 20, creneaux: ["MIDI" as const] };

test("cinq jours de pause reculent la fin de cinq jours", () => {
  assert.equal(iso(calculerDateFin({ ...base, fermetures: [], pauses: [pause] }).dateFin), "2027-01-25");
});

test("un jour en pause et fermé ne compte qu'une fois", () => {
  const fermeture = { id: "f", dateDebut: J("2027-01-14"), dateFin: J("2027-01-15"), creneaux: ["MIDI" as const, "SOIR" as const] };
  const r = calculerDateFin({ ...base, fermetures: [fermeture], pauses: [pause] });
  assert.equal(iso(r.dateFin), "2027-01-26");
  assert.equal(r.joursParFermeture.get("f"), 1);
});

test("le renouvellement déjà payé est décalé, puis remis en place si la pause est annulée", () => {
  const a = { id: "a", clientId: "awa", dateFin: J("2027-01-20"), ...base };
  const b = { ...a, id: "b", dateDebut: J("2027-01-21"), dateFin: J("2027-01-30"), dureeJours: 10 };
  const resume = (l: ReturnType<typeof recalculer>) => l.map((c) => [c.id, iso(c.nouveauDebut), iso(c.nouvelleFin)]);
  assert.deepEqual(resume(recalculer([{ ...a, pauses: [], pausesApres: [pause] }, b], [], [], auj)), [["a", "2027-01-01", "2027-01-25"], ["b", "2027-01-26", "2027-02-04"]]);
  const apres = [{ ...a, dateFin: J("2027-01-25"), pauses: [pause], pausesApres: [] }, { ...b, dateDebut: J("2027-01-26"), dateFin: J("2027-02-04") }];
  assert.deepEqual(resume(recalculer(apres, [], [], auj)), [["a", "2027-01-01", "2027-01-20"], ["b", "2027-01-21", "2027-01-30"]]);
});

test("statut : en pause seulement pendant la pause", () => {
  const a = { statut: "ACTIF" as const, dateDebut: J("2027-01-01"), dateFin: J("2027-01-25"), pauses: [pause] };
  assert.equal(statutReel(a, J("2027-01-09")), "ACTIF");
  assert.equal(statutReel(a, auj), "EN_PAUSE");
  assert.equal(statutReel(a, J("2027-01-14")), "EN_PAUSE", "dernier jour inclus");
  assert.equal(statutReel(a, J("2027-01-15")), "ACTIF");
  const suite = { ...a, dateDebut: J("2027-01-26"), dateFin: J("2027-02-20"), pauses: [] };
  assert.equal(abonnementCourant([suite, a], auj), a, "passe avant le renouvellement");
});

test("reprendre une pause en cours, annuler une pause à venir ou tout juste finie", () => {
  assert.equal(actionPause(pause, J("2027-01-12")), "reprendre");
  assert.equal(actionPause(pause, auj), "annuler", "commencée aujourd'hui : aucun jour passé à garder");
  assert.equal(actionPause(pause, J("2027-01-08")), "annuler");
  assert.equal(actionPause(pause, J("2027-01-21")), "annuler");
  assert.equal(actionPause(pause, J("2027-01-22")), null);
});

test("saisie : 7 jours en arrière et 60 jours au plus, dans l'ordre", () => {
  const erreurs = (dateDebut: string, dateFin: string, motif = "VOYAGE") => schemaPause(auj).safeParse({ dateDebut, dateFin, motif }).error?.issues.map((i) => i.message) ?? [];
  assert.deepEqual(erreurs("2027-01-10", "2027-01-10"), []);
  assert.deepEqual(erreurs("2027-01-03", "2027-01-08", "MALADIE"), []);
  assert.deepEqual(erreurs("2027-01-02", "2027-01-08"), ["tropTard"]);
  assert.deepEqual(erreurs("2027-01-12", "2027-01-11"), ["ordre"]);
  assert.deepEqual(erreurs("2027-01-10", "2027-03-10"), []);
  assert.deepEqual(erreurs("2027-01-10", "2027-03-11"), ["tropLong"]);
  assert.deepEqual(erreurs("2027-01-10", ""), ["dateFin"]);
  assert.deepEqual(erreurs("2027-01-10", "2027-01-11", "x"), ["motif"]);
});

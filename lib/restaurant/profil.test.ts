import assert from "node:assert/strict";
import { test } from "node:test";
import { schemaPersonnel } from "@/lib/personnel/validation";
import { lireFormulaire, lireHoraires, schemaProfil } from "@/lib/restaurant/profil";

function formulaire(plus: Record<string, string | null> = {}) {
  const f = new FormData();
  const base = { nom: "Chez Fatou", adresse: "", principale: "#12392e", secondaire: "#f2a93b", "MIDI-servi": "on", "MIDI-debut": "12:00", "MIDI-fin": "15:00", "SOIR-servi": "on", "SOIR-debut": "19:00", "SOIR-fin": "22:30", ...plus };
  for (const [k, v] of Object.entries(base)) if (v !== null) f.set(k, v);
  for (const c of ["MIDI", "SOIR"]) for (const j of ["1", "2"]) f.append(`${c}-jours`, j);
  return f;
}
const lire = (f: FormData) => schemaProfil.safeParse(lireFormulaire(f));
const erreurs = (plus: Record<string, string | null>) => lire(formulaire(plus)).error?.issues.map((i) => `${i.path.join(".")}:${i.message}`) ?? [];

test("profil valide, relu depuis la base", () => {
  const r = lire(formulaire());
  assert.ok(r.success);
  assert.equal(r.data.adresse, null);
  assert.deepEqual(lireHoraires(JSON.parse(JSON.stringify(r.data.horaires)))?.MIDI, { debut: "12:00", fin: "15:00", jours: [1, 2] });
  assert.equal(lireHoraires(null), null);
});

test("horaires : ordre, chevauchement, service absent, jours", () => {
  assert.deepEqual(erreurs({ "MIDI-fin": "11:00" }), ["horaires.MIDI:ordre"]);
  assert.deepEqual(erreurs({ "SOIR-debut": "14:00" }), ["horaires.SOIR:chevauche"]);
  assert.deepEqual(erreurs({ "SOIR-servi": null }), []);
  assert.deepEqual(erreurs({ "SOIR-servi": null, "MIDI-servi": null }), ["horaires.MIDI:aucunService"]);
  assert.deepEqual(erreurs({ "MIDI-debut": "" }), ["horaires.MIDI.debut:heures"]);
  const f = formulaire();
  f.delete("MIDI-jours");
  assert.equal(lire(f).error?.issues[0].message, "jours");
});

test("numéro WhatsApp : facultatif, au format international", () => {
  assert.equal(lire(formulaire()).data?.whatsapp, null);
  assert.equal(lire(formulaire({ whatsapp: "77 123 45 67" })).data?.whatsapp, "+221771234567");
  assert.deepEqual(erreurs({ whatsapp: "12" }), ["whatsapp:whatsapp"]);
});

test("couleur : uniquement #RRGGBB", () => assert.deepEqual(erreurs({ principale: "red;x" }), ["couleurs.principale:couleurs"]));

test("personnel : numéro obligatoire pour un serveur, facultatif en cuisine, jamais gérant", () => {
  const lireP = (v: object) => schemaPersonnel.safeParse({ nom: "Awa Ba", ...v });
  assert.equal(lireP({ role: "SERVEUR", telephone: "77 123 45 67" }).data?.telephone, "+221771234567");
  assert.equal(lireP({ role: "SERVEUR", telephone: "" }).error?.issues[0].message, "telephone");
  assert.equal(lireP({ role: "CUISINE", telephone: "" }).data?.telephone, null);
  assert.equal(lireP({ role: "CUISINE", telephone: "123" }).error?.issues[0].message, "telephone");
  assert.equal(lireP({ role: "GERANT", telephone: "77 123 45 67" }).success, false);
});

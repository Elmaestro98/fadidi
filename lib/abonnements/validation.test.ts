import assert from "node:assert/strict";
import { test } from "node:test";
import { memeNom, schemaVente } from "./validation";

const vente = { nom: " Awa Diop ", telephone: "77 654 32 10", formuleId: "f1", moyen: "WAVE", reference: "" };

test("une vente correcte est acceptée et normalisée", () => {
  const v = schemaVente.parse(vente);
  assert.equal(v.nom, "Awa Diop");
  assert.equal(v.telephone, "+221776543210");
  assert.equal(v.reference, null);
});

test("les champs manquants ou faux sont signalés un par un", () => {
  const r = schemaVente.safeParse({ nom: "A", telephone: "+33612345678", formuleId: null, moyen: "AUTRE" });
  assert.equal(r.success, false);
  const champs = new Set(r.error!.issues.map((i) => i.path[0]));
  assert.deepEqual(champs, new Set(["nom", "telephone", "formuleId", "moyen"]));
});

test("un prix envoyé par le navigateur est ignoré", () => {
  assert.equal("prixFcfa" in schemaVente.parse({ ...vente, prixFcfa: 1 }), false);
});

test("memeNom ignore accents, casse et espaces", () => {
  assert.equal(memeNom("Aïssatou  Ba", "aissatou ba "), true);
  assert.equal(memeNom("Awa Diop", "Awa Diouf"), false);
});

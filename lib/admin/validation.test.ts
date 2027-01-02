import assert from "node:assert/strict";
import { test } from "node:test";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { ecrireJour } from "@/lib/fermetures/validation";
import { schemaContact, schemaNote } from "@/lib/admin/validation";

test("contact : numéro sénégalais, ou vide pour l'effacer", () => {
  assert.deepEqual(schemaContact.parse({ contactNom: " Awa Diop ", telephone: "77 654 32 10" }), { contactNom: "Awa Diop", telephone: "+221776543210" });
  assert.deepEqual(schemaContact.parse({ contactNom: "", telephone: " " }), { contactNom: null, telephone: null });
  const faux = schemaContact.safeParse({ contactNom: "Awa", telephone: "12" });
  assert.deepEqual(faux.error?.issues.map((i) => i.path[0]), ["telephone"]);
});

test("note : rappel facultatif, jamais dans le passé", () => {
  const auj = aujourdhui();
  assert.equal(schemaNote.parse({ texte: "Rappeler", rappel: "" }).rappel, null);
  assert.deepEqual(schemaNote.parse({ texte: "Rappeler", rappel: ecrireJour(auj) }).rappel, auj);
  assert.equal(schemaNote.safeParse({ texte: "Rappeler", rappel: ecrireJour(ajouterJours(auj, -1)) }).success, false);
  assert.equal(schemaNote.safeParse({ texte: " ", rappel: "" }).success, false);
});

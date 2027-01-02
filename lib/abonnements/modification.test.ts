import assert from "node:assert/strict";
import { test } from "node:test";
import { schemaAjout, schemaModification } from "@/lib/abonnements/numeros-validation";

test("ajout : nom et numéro remis en forme", () => {
  const v = schemaAjout.parse({ nom: " Awa Diop ", telephone: "77 654 32 10" });
  assert.equal(v.nom, "Awa Diop");
  assert.equal(v.telephone, "+221776543210");
});

test("ajout et modification : nom vide ou numéro étranger refusés", () => {
  for (const schema of [schemaAjout, schemaModification]) {
    const r = schema.safeParse({ nom: " ", telephone: "+33612345678", telephone2: "" });
    assert.deepEqual(new Set(r.error?.issues.map((i) => i.path[0])), new Set(["nom", "telephone"]));
  }
});

test("modification : second numéro facultatif mais différent", () => {
  const base = { nom: "Awa Diop", telephone: "77 654 32 10" };
  assert.equal(schemaModification.parse({ ...base, telephone2: "" }).telephone2, null);
  assert.equal(schemaModification.safeParse({ ...base, telephone2: "776543210" }).error?.issues[0].message, "identiques");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { schemaAnnulation } from "@/lib/scan/annulation-validation";

test("annulation : motif obligatoire, précision obligatoire pour « autre »", () => {
  assert.equal(schemaAnnulation.safeParse({}).success, false);
  assert.equal(schemaAnnulation.safeParse({ motif: "inconnu" }).success, false);
  assert.equal(schemaAnnulation.safeParse({ motif: "doublon" }).success, true);
  assert.equal(schemaAnnulation.safeParse({ motif: "autre", precision: "  " }).error?.issues[0].path[0], "precision");
  assert.equal(schemaAnnulation.safeParse({ motif: "autre", precision: "Plat renversé" }).success, true);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { schemaNumeros } from "@/lib/abonnements/numeros-validation";

test("numéros du client : principal obligatoire, second facultatif et différent", () => {
  assert.deepEqual(schemaNumeros.parse({ telephone: "77 123 45 67", telephone2: " " }), { telephone: "+221771234567", telephone2: null });
  assert.equal(schemaNumeros.parse({ telephone: "77 123 45 67", telephone2: "781234567" }).telephone2, "+221781234567");
  assert.equal(schemaNumeros.safeParse({ telephone: "", telephone2: "" }).error?.issues[0].path[0], "telephone");
  assert.equal(schemaNumeros.safeParse({ telephone: "771234567", telephone2: "12" }).error?.issues[0].path[0], "telephone2");
  assert.equal(schemaNumeros.safeParse({ telephone: "771234567", telephone2: "+221 77 123 45 67" }).error?.issues[0].message, "identiques");
});

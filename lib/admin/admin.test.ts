import assert from "node:assert/strict";
import { test } from "node:test";
import { lireChangements } from "@/lib/admin/changements";
import { schemaRestaurant, slugifier } from "@/lib/admin/validation";

const saisie = { nom: "Chez Awa", nomGerant: "Awa Diop", email: " Awa@Exemple.SN ", offre: "PRO" };

test("adresse courte d'un restaurant", () => {
  assert.equal(slugifier("Chez Fatou"), "chez-fatou");
  assert.equal(slugifier("  L'Étoile d'Or ! "), "l-etoile-d-or");
});

test("création d'un restaurant : email mis en minuscules, champs vérifiés", () => {
  assert.equal(schemaRestaurant.parse(saisie).email, "awa@exemple.sn");
  assert.equal(schemaRestaurant.safeParse({ ...saisie, email: "awa" }).success, false);
  assert.equal(schemaRestaurant.safeParse({ ...saisie, offre: "GRATUIT" }).success, false);
  assert.equal(schemaRestaurant.safeParse({ ...saisie, nom: "!!!" }).success, false);
});

test("journal : identifiants retirés, numéros masqués", () => {
  assert.deepEqual(lireChangements({ offre: "STARTER", telephone: "+221770000000" }, { offre: "PRO", telephone: "+221780000000", clientId: "x" }), [
    { cle: "offre", avant: "STARTER", apres: "PRO" },
    { cle: "telephone", avant: "•••", apres: "•••" },
  ]);
  assert.deepEqual(lireChangements(null, { repas: 3 }), [{ cle: "repas", avant: null, apres: "3" }]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { estSurLaListe, listeEmails } from "@/lib/auth/super-admin";

test("variable absente ou vide : aucun super-admin", () => {
  for (const v of [undefined, "", " , "]) assert.deepEqual(listeEmails.parse(v), []);
  assert.equal(estSurLaListe("awa@exemple.sn", []), false);
  assert.equal(estSurLaListe(null, ["awa@exemple.sn"]), false);
});

test("un ou plusieurs emails, sans tenir compte des majuscules", () => {
  const liste = listeEmails.parse(" Awa@Exemple.sn, moussa@exemple.sn ");
  assert.equal(estSurLaListe("awa@exemple.SN", liste), true);
  assert.equal(estSurLaListe("moussa@exemple.sn", liste), true);
  // L'adresse entière doit correspondre, pas seulement une partie.
  assert.equal(estSurLaListe("a@exemple.sn", liste), false);
});

test("une valeur mal écrite est refusée", () => {
  assert.equal(listeEmails.safeParse("pas-un-email").success, false);
});

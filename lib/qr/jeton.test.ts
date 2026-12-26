import assert from "node:assert/strict";
import { test } from "node:test";
import { calculerGraine, verifierJeton } from "@/lib/qr/graine";
import { DUREE_FENETRE_MS, fabriquerJeton, fenetreDe, importerGraine, lireJeton } from "@/lib/qr/jeton";

const SECRET = "secret-de-test-uniquement-0123456789";
const APPAREIL = "cmxappareil00000000000001";
const RESTO = "cmxrestaurant000000000001";
const T = Date.UTC(2026, 11, 26, 13, 0, 10);

/** Comme le téléphone : la graine arrive en texte, puis le code est fabriqué dans le navigateur. */
async function code(version = 1, instant = T, appareil = APPAREIL) {
  const cle = await importerGraine(calculerGraine(SECRET, appareil, version).toString("base64url"));
  return fabriquerJeton(cle, APPAREIL, RESTO, fenetreDe(instant));
}
const verifier = (texte: string, instant = T, version = 1, secret = SECRET) => verifierJeton(lireJeton(texte)!, secret, version, instant);

test("un code du téléphone est reconnu par le serveur", async () => {
  const lu = lireJeton(await code());
  assert.equal(lu?.appareilId, APPAREIL);
  assert.equal(lu?.restaurantId, RESTO);
  assert.equal(verifier(await code()), "ok");
});

test("accepté dans sa tranche et la suivante, puis périmé ; jamais en avance", async () => {
  const c = await code();
  assert.equal(verifier(c, T + DUREE_FENETRE_MS), "ok");
  assert.equal(verifier(c, T + 2 * DUREE_FENETRE_MS), "perime");
  assert.equal(verifier(c, T - DUREE_FENETRE_MS), "perime");
});

test("refusé : autre appareil, graine remplacée, autre clé, contenu modifié", async () => {
  assert.equal(verifier(await code(1, T, "cmxappareil00000000000002")), "faux");
  assert.equal(verifier(await code(), T, 2), "faux");
  assert.equal(verifier(await code(), T, 1, "une-autre-cle"), "faux");
  assert.equal(verifier((await code()).replace(RESTO, "cmxrestaurant000000000002")), "faux");
});

test("un QR quelconque n'est pas un code Fadidi", () => {
  for (const texte of ["", "https://example.com", "F1.a.b.c.d", "F1"]) assert.equal(lireJeton(texte), null);
});

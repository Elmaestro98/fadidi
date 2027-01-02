import assert from "node:assert/strict";
import { test } from "node:test";
import { centrer, estJpeg, NOM_PHOTO, reduire } from "@/lib/photos/regles";

test("photo : seul un vrai JPEG est accepté", () => {
  assert.equal(estJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), true);
  assert.equal(estJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), false);
  assert.equal(estJpeg(new TextEncoder().encode("<script>")), false);
  assert.equal(estJpeg(new Uint8Array()), false);
});

test("photo : nom sans chemin ni autre extension", () => {
  assert.equal(NOM_PHOTO.test("3b241101-e2bb-4255-8caf-4136c566a962.jpg"), true);
  for (const refuse of ["../secret.jpg", "a/3b241101-e2bb-4255-8caf-4136c566a962.jpg", "3b241101-e2bb-4255-8caf-4136c566a962.svg", ""]) assert.equal(NOM_PHOTO.test(refuse), false);
});

test("logo : entier et centré dans un carré", () => {
  assert.deepEqual(centrer(1000, 500, 512), { x: 0, y: 128, l: 512, h: 256 });
  assert.deepEqual(centrer(100, 200, 512), { x: 128, y: 0, l: 256, h: 512 });
  assert.deepEqual(centrer(64, 64, 512), { x: 0, y: 0, l: 512, h: 512 });
});

test("photo : réduite sans être déformée ni agrandie", () => {
  assert.deepEqual(reduire(4000, 3000), { largeur: 1200, hauteur: 900 });
  assert.deepEqual(reduire(3000, 4000), { largeur: 900, hauteur: 1200 });
  assert.deepEqual(reduire(640, 480), { largeur: 640, hauteur: 480 });
});

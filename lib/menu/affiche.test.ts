import assert from "node:assert/strict";
import { test } from "node:test";
import { accentSur, cadrer, contraste, couperLignes, grille, texteSur } from "@/lib/menu/affiche";

test("le texte reste lisible sur toutes les couleurs de restaurant", () => {
  assert.equal(Math.round(contraste("#000000", "#ffffff")), 21);
  for (const fond of ["#12392e", "#f2a93b", "#ffffff", "#000000", "#808080", "#ff0000", "#00ff00", "#0000ff"]) assert.ok(contraste(texteSur(fond), fond) >= 3, fond);
  assert.equal(accentSur("#f2a93b", "#12392e"), "#f2a93b");
  assert.equal(accentSur("#12392e", "#12392e"), texteSur("#12392e"), "deux couleurs identiques");
});

test("photo recadrée au centre, sans déformation", () => {
  assert.deepEqual(cadrer(1200, 900, { l: 400, h: 400 }), { x: 150, y: 0, l: 900, h: 900 });
  assert.deepEqual(cadrer(900, 1200, { l: 400, h: 400 }), { x: 0, y: 150, l: 900, h: 900 });
});

test("grille : la première photo d'un nombre impair est en grand", () => {
  const zone = { x: 0, y: 0, l: 1000, h: 1000 };
  assert.deepEqual(grille(1, zone, 20), [{ x: 0, y: 0, l: 1000, h: 1000 }]);
  const trois = grille(3, zone, 20);
  assert.equal(trois[0].l, 1000);
  assert.ok(trois[0].h > trois[1].h);
  assert.deepEqual([trois[1].x, trois[2].x], [0, 510]);
  for (const n of [2, 3, 4, 5, 6]) {
    const derniere = grille(n, zone, 20)[n - 1];
    assert.equal(Math.round(derniere.y + derniere.h), 1000, `${n} photos remplissent la hauteur`);
  }
  assert.equal(grille(6, zone, 20).length, 6);
});

test("retours à la ligne", () => {
  const mesurer = (t: string) => t.length;
  assert.deepEqual(couperLignes("riz au poisson", 10, 2, mesurer), ["riz au", "poisson"]);
  assert.deepEqual(couperLignes("un deux trois quatre", 8, 2, mesurer), ["un deux", "trois…"]);
  assert.deepEqual(couperLignes("anticonstitutionnellement", 10, 1, mesurer), ["anticonst…"]);
  assert.deepEqual(couperLignes("", 10, 2, mesurer), []);
});

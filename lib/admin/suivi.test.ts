import assert from "node:assert/strict";
import { test } from "node:test";
import { ajouterJours } from "@/lib/dates";
import { estAsurveiller, filtrerRestaurants } from "@/lib/admin/suivi";

const auj = new Date("2026-12-31T00:00:00Z");
const r = (nom: string, a: Partial<{ statut: "ACTIF" | "SUSPENDU"; createdAt: Date; dernierRepas: Date | null; gerants: string[]; payeJusquau: Date | null; aRappeler: boolean }> = {}) => ({
  nom, statut: "ACTIF" as const, createdAt: ajouterJours(auj, -60), dernierRepas: auj, gerants: ["Awa Diop"], essaiJusquau: null, payeJusquau: null, aRappeler: false, ...a,
});

test("à surveiller : actif, ancien, sans repas depuis plus de 7 jours", () => {
  assert.equal(estAsurveiller(r("A"), auj), false);
  assert.equal(estAsurveiller(r("A", { dernierRepas: ajouterJours(auj, -8) }), auj), true);
  assert.equal(estAsurveiller(r("A", { dernierRepas: null }), auj), true);
  assert.equal(estAsurveiller(r("A", { dernierRepas: null, createdAt: ajouterJours(auj, -2) }), auj), false, "tout neuf");
  assert.equal(estAsurveiller(r("A", { dernierRepas: null, statut: "SUSPENDU" }), auj), false);
});

test("filtre et recherche sans accents", () => {
  const liste = [r("L'Étoile d'Or", { aRappeler: true }), r("Chez Fatou", { statut: "SUSPENDU", gerants: ["Moussa Sène"] }), r("Le Baobab", { dernierRepas: null, payeJusquau: ajouterJours(auj, -3) })];
  const noms = (filtre: Parameters<typeof filtrerRestaurants>[1], q = "") => filtrerRestaurants(liste, filtre, q, auj).map((x) => x.nom);
  assert.equal(noms("all").length, 3);
  assert.deepEqual(noms("all", "etoile"), ["L'Étoile d'Or"]);
  assert.deepEqual(noms("all", "SENE"), ["Chez Fatou"]);
  assert.deepEqual(noms("suspended"), ["Chez Fatou"]);
  assert.deepEqual(noms("idle"), ["Le Baobab"]);
  assert.deepEqual(noms("callback"), ["L'Étoile d'Or"]);
  assert.deepEqual(noms("late"), ["Le Baobab"]);
  assert.deepEqual(noms("active", "fatou"), []);
});

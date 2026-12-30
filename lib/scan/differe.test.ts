import assert from "node:assert/strict";
import { test } from "node:test";
import { DUREE_FENETRE_MS, fenetreDe } from "@/lib/qr/jeton";
import { controlerSansReseau, instantDuCode, retardAccepte, RETARD_MAX_MS } from "@/lib/scan/differe";

const APPAREIL = "cmxappareil00000000000001";
const RESTO = "cmxrestaurant000000000001";
const T = Date.UTC(2026, 11, 27, 13, 0, 10);
const code = `F1.${APPAREIL}.${RESTO}.${fenetreDe(T).toString(36)}.${"A".repeat(22)}`;
const motif = (texte: string, resto = RESTO, instant = T) => {
  const c = controlerSansReseau(texte, resto, instant);
  return c.ok ? "ok" : c.motif;
};

test("sans réseau : code du moment gardé, photo ancienne refusée", () => {
  assert.equal(motif(code), "ok");
  assert.equal(motif(code, RESTO, T + 2 * DUREE_FENETRE_MS), "ok");
  assert.equal(motif(code, RESTO, T + 3 * DUREE_FENETRE_MS), "codePerime");
  assert.equal(motif(code, RESTO, T - 2 * DUREE_FENETRE_MS), "codePerime");
});

test("sans réseau : autre restaurant et QR quelconque refusés", () => {
  assert.equal(motif(code, "cmxrestaurant000000000002"), "autreRestaurant");
  assert.equal(motif("https://example.com"), "codeInvalide");
});

test("au retour du réseau : 48 heures au plus, jamais dans le futur", () => {
  const fenetre = fenetreDe(T);
  assert.equal(retardAccepte(fenetre, T), true);
  assert.equal(retardAccepte(fenetre, T + RETARD_MAX_MS - DUREE_FENETRE_MS), true);
  assert.equal(retardAccepte(fenetre, T + RETARD_MAX_MS + DUREE_FENETRE_MS), false);
  assert.equal(retardAccepte(fenetre + 1, T), false);
});

test("le repas garde l'heure du scan, pas celle de l'envoi", () => {
  assert.equal(instantDuCode(fenetreDe(T)).toISOString(), "2026-12-27T13:00:00.000Z");
});

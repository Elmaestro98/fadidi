import assert from "node:assert/strict";
import { test } from "node:test";
import { resteRemboursable, schemaAnnulation, valeurRestante } from "@/lib/abonnements/annulation-validation";

test("motif obligatoire, montant facultatif", () => {
  assert.deepEqual(schemaAnnulation.parse({ motif: " Vente par erreur ", montant: "" }), { motif: "Vente par erreur", montant: 0, moyen: "ESPECES" });
  assert.equal(schemaAnnulation.parse({ motif: "Départ", montant: "12 500", moyen: "WAVE" }).montant, 12_500);
  assert.equal(schemaAnnulation.safeParse({ motif: "  ", montant: "0" }).success, false);
  for (const montant of ["-500", "12,5", "abc"]) assert.equal(schemaAnnulation.safeParse({ motif: "Départ", montant }).success, false);
});

test("valeur des repas restants, en FCFA entiers", () => {
  assert.equal(valeurRestante({ prixFcfa: 25_000, nombreRepas: 20, repasRestants: 5 }, 25_000), 6_250);
  assert.equal(valeurRestante({ prixFcfa: 10_000, nombreRepas: 3, repasRestants: 1 }, 10_000), 3_333);
  // Repas offerts par une correction : jamais plus que le prix payé.
  assert.equal(valeurRestante({ prixFcfa: 25_000, nombreRepas: 20, repasRestants: 22 }, 25_000), 25_000);
  assert.equal(valeurRestante({ prixFcfa: 25_000, nombreRepas: null, repasRestants: null }, 25_000), null);
});

test("reste remboursable : payé moins déjà rendu", () => {
  assert.equal(resteRemboursable([{ nature: "ENCAISSEMENT", montantFcfa: 25_000 }, { nature: "REMBOURSEMENT", montantFcfa: 5_000 }]), 20_000);
  assert.equal(resteRemboursable([]), 0);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { valeurRestante } from "./annulation-validation";
import { resteAPayer, schemaVersement } from "./reste";

const recu = (montantFcfa: number) => ({ nature: "ENCAISSEMENT" as const, montantFcfa });

test("reste à payer : prix moins versements, rien si annulé", () => {
  const abonnement = { prixFcfa: 25_000, statut: "ACTIF" };
  assert.equal(resteAPayer(abonnement, []), 25_000);
  assert.equal(resteAPayer(abonnement, [recu(10_000), recu(5_000)]), 10_000);
  assert.equal(resteAPayer(abonnement, [recu(25_000)]), 0);
  assert.equal(resteAPayer({ ...abonnement, statut: "EXPIRE" }, [recu(10_000)]), 15_000, "toujours dû après la fin");
  assert.equal(resteAPayer({ ...abonnement, statut: "ANNULE" }, [recu(10_000)]), 0);
});

test("versement : montant entier et positif", () => {
  assert.equal(schemaVersement.parse({ montant: "5 000", moyen: "WAVE" }).montant, 5_000);
  for (const montant of ["0", "-5", "12,5", ""]) assert.equal(schemaVersement.safeParse({ montant, moyen: "WAVE" }).success, false);
});

test("annulation d'un abonnement payé en partie : les repas pris sont déduits du versement", () => {
  const abonnement = { prixFcfa: 20_000, nombreRepas: 20, repasRestants: 10 };
  assert.equal(valeurRestante(abonnement, 15_000), 5_000, "10 repas pris valent 10 000");
  assert.equal(valeurRestante(abonnement, 8_000), 0, "il a mangé plus qu'il n'a payé");
});

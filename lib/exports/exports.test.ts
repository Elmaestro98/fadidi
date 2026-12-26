import assert from "node:assert/strict";
import { test } from "node:test";
import { fabriquerExcel } from "@/lib/exports/excel";
import { fabriquerPdf, textePdf } from "@/lib/exports/pdf";
import type { Tableau } from "@/lib/exports/tableau";
import { schemaExport } from "@/lib/exports/validation";

const tableau: Tableau = {
  titre: "Repas servis",
  restaurant: "Chez Fatou",
  periode: "Du 1 au 31 décembre 2026",
  creation: "Créé le 26 décembre 2026",
  colonnes: [
    { titre: "Date", genre: "date", largeur: 12 },
    { titre: "Heure", genre: "heure", largeur: 8 },
    { titre: "Client", genre: "texte", largeur: 26 },
    { titre: "Montant", genre: "montant", largeur: 14 },
  ],
  lignes: Array.from({ length: 120 }, (_, i) => [new Date("2026-12-26T13:22:00Z"), new Date("2026-12-26T13:22:00Z"), i === 0 ? "=Aïssatou Ŋom" : "Awa Diop", i === 1 ? null : 25_000]),
  resume: [{ nom: "Total", valeur: 3_000_000, montant: true }],
};
const debutDe = (octets: Uint8Array, n: number) => Buffer.from(octets.slice(0, n)).toString("latin1");

test("les deux formats produisent un vrai fichier", async () => {
  assert.equal(debutDe(fabriquerPdf(tableau), 5), "%PDF-");
  assert.equal(debutDe(await fabriquerExcel(tableau), 2), "PK");
});

test("un tableau vide ne fait pas échouer la mise en forme", async () => {
  const vide = { ...tableau, lignes: [] };
  assert.equal(debutDe(fabriquerPdf(vide), 5), "%PDF-");
  assert.equal(debutDe(await fabriquerExcel(vide), 2), "PK");
});

test("texte du PDF : accents gardés, caractères absents remplacés", () => {
  assert.equal(textePdf("Aïssatou Ŋom, 25\u202f000\u00a0FCFA"), "Aïssatou Nom, 25 000 FCFA");
  assert.equal(textePdf("Œuf à 5 €"), "Œuf à 5 €");
  assert.equal(textePdf("字"), "?");
});

test("demande d'export : période vérifiée", () => {
  const demande = (debut: string, fin: string, type = "repas") => schemaExport.safeParse({ type, format: "pdf", debut, fin }).success;
  assert.equal(demande("2026-12-01", "2026-12-31"), true);
  assert.equal(demande("2026-12-31", "2026-12-01"), false);
  assert.equal(demande("2026-02-31", "2026-12-01"), false);
  assert.equal(demande("2026-01-01", "2026-12-31"), true);
  assert.equal(demande("2025-01-01", "2026-12-31"), false);
  assert.equal(demande("2025-01-01", "2026-12-31", "abonnes"), true);
  assert.equal(demande("2026-12-01", "2026-12-31", "autre"), false);
});

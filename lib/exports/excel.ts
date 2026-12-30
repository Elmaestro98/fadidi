import writeExcelFile, { type Cell, type Row } from "write-excel-file/node";
import type { Colonne, Tableau, Valeur } from "@/lib/exports/tableau";

/* Un fichier Excel ne connaît pas le thème : ce sont les couleurs de la charte. */
const EN_TETE = { fontWeight: "bold", backgroundColor: "#12392e", textColor: "#fbf3e7" } as const;
const FORMATS: Record<Colonne["genre"], string> = { texte: "@", date: "dd/mm/yyyy", heure: "hh:mm", nombre: "#,##0", montant: "#,##0" };

function cellule(valeur: Valeur, genre: Colonne["genre"]): Cell {
  if (valeur === null) return null;
  const format = FORMATS[genre];
  // Toujours typé : un nom qui commence par « = » reste du texte, jamais une formule.
  if (valeur instanceof Date) return { type: Date, value: valeur, format };
  if (typeof valeur === "number") return { type: Number, value: valeur, format };
  return { type: String, value: valeur, format: FORMATS.texte };
}

/** Met un tableau en Excel : une feuille de données triable et filtrable, une feuille de totaux. */
export async function fabriquerExcel(t: Tableau): Promise<Uint8Array<ArrayBuffer>> {
  const donnees: Row[] = [
    t.colonnes.map((c) => ({ value: c.titre, ...EN_TETE })),
    ...t.lignes.map((ligne) => ligne.map((v, i) => cellule(v, t.colonnes[i].genre))),
  ];
  const resume: Row[] = [
    [{ value: t.titre, fontWeight: "bold", fontSize: 16 }],
    [t.restaurant],
    [t.periode],
    [],
    ...t.resume.map((r): Row => [r.nom, { type: Number, value: r.valeur, format: r.montant ? '#,##0 "FCFA"' : "#,##0", fontWeight: "bold" }]),
    [],
    [t.creation],
  ];
  // Zone écrite en entier : avec « true », la bibliothèque ne sait pas compter les colonnes et refuse le fichier.
  const filtre = { from: { row: 1, column: 1 }, to: { row: donnees.length, column: t.colonnes.length } };
  const fichier = await writeExcelFile([
    { sheet: "Données", data: donnees, columns: t.colonnes.map((c) => ({ width: c.largeur })), stickyRowsCount: 1, autoFilter: filtre, orientation: "landscape" },
    { sheet: "Résumé", data: resume, columns: [{ width: 38 }, { width: 22 }] },
  ]).toArrayBuffer();
  return new Uint8Array(fichier);
}

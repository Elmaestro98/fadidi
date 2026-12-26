import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formaterDateCourte, formaterFcfa, formaterHeure, formaterNombre } from "@/lib/format";
import type { Colonne, Tableau, Valeur } from "@/lib/exports/tableau";

/* Un PDF ne connaît pas le thème : ce sont les couleurs de la charte, en rouge-vert-bleu. */
const VERT: [number, number, number] = [18, 57, 46];
const CREME: [number, number, number] = [251, 243, 231];
const DOUX: [number, number, number] = [75, 99, 89];
const LIGNE: [number, number, number] = [227, 216, 198];

const MARGE = 12;
const HORS_LATIN1 = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const REMPLACEMENTS: Record<string, string> = { ŋ: "n", Ŋ: "N", "−": "-" };

/**
 * Les polices intégrées aux PDF ne couvrent que l'Europe de l'Ouest. Le reste (ŋ du wolof, espaces fines des
 * montants) est remplacé par le caractère le plus proche, au lieu de sortir illisible.
 */
export function textePdf(texte: string): string {
  return [...texte.replace(/[\u2000-\u200a\u202f\u00a0]/g, " ")]
    .map((c) => {
      if (c.charCodeAt(0) <= 0xff || HORS_LATIN1.includes(c)) return c;
      const simple = REMPLACEMENTS[c] ?? c.normalize("NFD").replace(/\p{Diacritic}/gu, "");
      return simple.length > 0 && simple.charCodeAt(0) <= 0xff ? simple : "?";
    })
    .join("");
}

function ecrire(valeur: Valeur, genre: Colonne["genre"]): string {
  if (valeur === null) return "";
  if (valeur instanceof Date) return genre === "heure" ? formaterHeure(valeur) : formaterDateCourte(valeur);
  return textePdf(typeof valeur === "number" ? formaterNombre(valeur) : valeur);
}

const aDroite = (genre: Colonne["genre"]) => genre === "nombre" || genre === "montant";

/** Met un tableau en PDF A4, avec en-tête, totaux et numéros de page. */
export function fabriquerPdf(t: Tableau): Uint8Array<ArrayBuffer> {
  const doc = new jsPDF({ orientation: "landscape", format: "a4", compress: true });
  const largeurPage = doc.internal.pageSize.getWidth();
  const hauteurPage = doc.internal.pageSize.getHeight();
  const utile = largeurPage - 2 * MARGE;
  doc.setProperties({ title: textePdf(`${t.titre} - ${t.restaurant}`), creator: "Fadidi" });

  doc.setFillColor(...VERT).rect(0, 0, largeurPage, 28, "F");
  doc.setTextColor(...CREME).setFont("helvetica", "bold").setFontSize(18).text(textePdf(t.titre), MARGE, 13);
  doc.setFont("helvetica", "normal").setFontSize(11).text(textePdf(`${t.restaurant} · ${t.periode}`), MARGE, 21);
  doc.setFont("helvetica", "bold").setFontSize(14).text("Fadidi", largeurPage - MARGE, 13, { align: "right" });

  autoTable(doc, {
    startY: 34,
    margin: { left: MARGE, right: MARGE },
    theme: "plain",
    body: [t.resume.map((r) => textePdf(r.nom)), t.resume.map((r) => textePdf(r.montant ? formaterFcfa(r.valeur) : formaterNombre(r.valeur)))],
    styles: { fontSize: 9, textColor: DOUX, cellPadding: { top: 0.5, bottom: 0.5, left: 0, right: 4 } },
    didParseCell: ({ row, cell }) => {
      if (row.index === 1) Object.assign(cell.styles, { fontSize: 12, fontStyle: "bold", textColor: VERT });
    },
  });

  const total = t.colonnes.reduce((n, c) => n + c.largeur, 0);
  autoTable(doc, {
    startY: 50,
    margin: { left: MARGE, right: MARGE, top: 14, bottom: 14 },
    head: [t.colonnes.map((c) => textePdf(c.titre))],
    body: t.lignes.map((ligne) => ligne.map((v, i) => ecrire(v, t.colonnes[i].genre))),
    styles: { fontSize: 8.5, textColor: VERT, lineColor: LIGNE, lineWidth: { bottom: 0.2 }, cellPadding: 1.8, overflow: "linebreak" },
    headStyles: { fillColor: VERT, textColor: CREME, fontStyle: "bold" },
    alternateRowStyles: { fillColor: CREME },
    bodyStyles: { fillColor: false },
    columnStyles: Object.fromEntries(t.colonnes.map((c, i) => [i, { cellWidth: (c.largeur / total) * utile, halign: aDroite(c.genre) ? ("right" as const) : ("left" as const) }])),
    didParseCell: ({ section, column, cell }) => {
      if (section === "head" && aDroite(t.colonnes[column.index].genre)) cell.styles.halign = "right";
    },
  });

  const pages = doc.getNumberOfPages();
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...DOUX);
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.text(textePdf(t.creation), MARGE, hauteurPage - 6);
    doc.text(`${page} / ${pages}`, largeurPage - MARGE, hauteurPage - 6, { align: "right" });
  }
  return new Uint8Array(doc.output("arraybuffer"));
}

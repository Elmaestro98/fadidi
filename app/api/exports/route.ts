import { NextResponse } from "next/server";
import { journaliser } from "@/lib/audit";
import { lireSessionEquipe } from "@/lib/auth/espaces";
import { aujourdhui } from "@/lib/dates";
import { lireExport } from "@/lib/exports/donnees";
import { schemaExport } from "@/lib/exports/validation";
import { ecrireJour } from "@/lib/fermetures/validation";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FICHIERS = {
  pdf: { extension: "pdf", mime: "application/pdf" },
  excel: { extension: "xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
} as const;

const refuser = (erreur: "acces" | "periode" | "vide" | "trop" | "serveur", status: number) => NextResponse.json({ erreur }, { status });

/** Fabrique un export PDF ou Excel (F-48), réservé au gérant. Chaque export est noté au journal : il contient des données personnelles. */
export async function POST(requete: Request) {
  const session = await lireSessionEquipe("gerant");
  if (!session) return refuser("acces", 401);
  const { utilisateur, restaurant } = session;

  const lecture = schemaExport.safeParse(await requete.json().catch(() => null));
  if (!lecture.success) return refuser("periode", 400);
  const { type, format, debut, fin } = lecture.data;

  try {
    const tableau = await lireExport({ restaurant, auteur: utilisateur.nom, ...lecture.data });
    if (tableau === "vide") return refuser("vide", 404);
    if (tableau === "trop") return refuser("trop", 413);

    // Chargés seulement ici : ces bibliothèques sont lourdes.
    const contenu = format === "pdf" ? (await import("@/lib/exports/pdf")).fabriquerPdf(tableau) : await (await import("@/lib/exports/excel")).fabriquerExcel(tableau);
    const periode = type === "abonnes" ? ecrireJour(aujourdhui()) : `${ecrireJour(debut)}-au-${ecrireJour(fin)}`;
    await journaliser({
      restaurantId: restaurant.id,
      auteurId: utilisateur.id,
      action: "export.telecharge",
      cible: `Restaurant:${restaurant.id}`,
      apres: { type, format, periode, lignes: tableau.lignes.length },
    });
    return new NextResponse(contenu, {
      headers: {
        "Content-Type": FICHIERS[format].mime,
        "Content-Disposition": `attachment; filename="fadidi-${type}-${periode}.${FICHIERS[format].extension}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (erreur) {
    console.error("Export impossible", erreur instanceof Error ? erreur.name : "inconnue");
    return refuser("serveur", 500);
  }
}

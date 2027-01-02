import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/** Vercel envoie CRON_SECRET avec chaque appel. Sans ce secret bien réglé, personne ne peut lancer une tâche. */
function autorise(requete: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const empreinte = (texte: string) => createHash("sha256").update(texte).digest();
  return timingSafeEqual(empreinte(requete.headers.get("authorization") ?? ""), empreinte(`Bearer ${secret}`));
}

/** Lance une tâche automatique et renvoie son résultat, sans aucune donnée personnelle. */
export async function lancerTache(requete: Request, tache: () => Promise<Record<string, number>>) {
  if (!autorise(requete)) return NextResponse.json({ erreur: "acces" }, { status: 401 });
  try {
    return NextResponse.json(await tache());
  } catch (erreur) {
    console.error("Tâche automatique échouée", new URL(requete.url).pathname, erreur instanceof Error ? erreur.name : "inconnue");
    return NextResponse.json({ erreur: "serveur" }, { status: 500 });
  }
}

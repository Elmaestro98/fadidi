import { lirePhoto } from "@/lib/photos/stockage";
import { NOM_PHOTO } from "@/lib/photos/regles";

/**
 * Photo d'un plat, lue dans le stockage privé. Sans connexion : comme un menu affiché en vitrine, elle ne
 * contient aucune donnée personnelle, et son nom ne se devine pas. Une nouvelle photo a un nouveau nom : la
 * copie du téléphone reste donc toujours bonne.
 */
export async function GET(_requete: Request, { params }: { params: Promise<{ nom: string }> }) {
  const { nom } = await params;
  if (!NOM_PHOTO.test(nom)) return new Response(null, { status: 404 });
  try {
    const photo = await lirePhoto("plats", nom);
    if (!photo?.ok || !photo.body) return new Response(null, { status: photo?.status === 404 ? 404 : 503 });
    return new Response(photo.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch (erreur) {
    console.error("Photo illisible", erreur instanceof Error ? erreur.name : "inconnue");
    return new Response(null, { status: 503 });
  }
}

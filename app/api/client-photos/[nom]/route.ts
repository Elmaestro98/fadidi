import { lireSessionEquipe } from "@/lib/auth/espaces";
import { getUtilisateur } from "@/lib/auth/session";
import { peutVoirPhoto } from "@/lib/abonnements/photo-client";
import { NOM_PHOTO } from "@/lib/photos/regles";
import { lirePhoto } from "@/lib/photos/stockage";

export const dynamic = "force-dynamic";

const introuvable = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * Photo d'un client : donnée personnelle, réservée aux serveurs et gérants du restaurant qui l'a prise, et au
 * client lui-même. Un refus répond « introuvable », pour ne pas révéler qu'une photo existe.
 */
export async function GET(_requete: Request, { params }: { params: Promise<{ nom: string }> }) {
  const { nom } = await params;
  if (!NOM_PHOTO.test(nom)) return introuvable();
  try {
    const equipe = await lireSessionEquipe("serveur");
    const personne = await getUtilisateur();
    const permis = (equipe && (await peutVoirPhoto(nom, { restaurantId: equipe.restaurant.id }))) || (personne && (await peutVoirPhoto(nom, { utilisateurId: personne.id })));
    if (!permis) return introuvable();
    const photo = await lirePhoto("clients", nom);
    if (!photo?.ok || !photo.body) return photo?.status === 404 ? introuvable() : new Response(null, { status: 503 });
    // « private » : gardée une journée par ce téléphone seulement, jamais par un serveur intermédiaire.
    return new Response(photo.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } });
  } catch (erreur) {
    console.error("Photo illisible", erreur instanceof Error ? erreur.name : "inconnue");
    return new Response(null, { status: 503 });
  }
}

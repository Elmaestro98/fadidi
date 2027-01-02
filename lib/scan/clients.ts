import "server-only";
import { Role } from "@prisma/client";
import { correspond } from "@/lib/abonnements/recherche";
import { lirePhotosClients } from "@/lib/abonnements/photo-client";
import { pausesDu } from "@/lib/abonnements/pause-regles";
import { abonnementCourant, statutReel } from "@/lib/abonnements/statut";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { db } from "@/lib/db";

const MAX = 10;
const CHAMPS = { id: true, nom: true, telephone: true, telephone2: true } as const;

/** Clients du restaurant pour la validation sans téléphone (F-25) : par nom ou numéro, sinon les derniers venus. */
export async function chercherClients(restaurantId: string, recherche: string) {
  const membres = { some: { restaurantId, role: Role.CLIENT, actif: true } };
  let trouves;
  if (recherche) {
    // Lecture légère de tous les noms : la recherche ignore les accents, ce que la base ne fait pas seule.
    const tous = await db.utilisateur.findMany({ where: { membres }, select: CHAMPS });
    trouves = tous.filter((c) => correspond(c, recherche)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  } else {
    const repas = await db.repas.findMany({
      where: { restaurantId, dateHeure: { gte: ajouterJours(aujourdhui(), -7) }, client: { membres } },
      orderBy: { dateHeure: "desc" },
      take: 60,
      select: { client: { select: CHAMPS } },
    });
    trouves = [...new Map(repas.map((r) => [r.client.id, r.client])).values()];
  }
  const visibles = trouves.slice(0, MAX);
  const abonnements = await db.abonnement.findMany({
    where: { restaurantId, clientId: { in: visibles.map((c) => c.id) }, statut: { not: "ANNULE" } },
    select: { clientId: true, nombreRepas: true, repasRestants: true, statut: true, dateDebut: true, dateFin: true, pauses: pausesDu(aujourdhui()) },
  });
  const photos = await lirePhotosClients(restaurantId, visibles.map((c) => c.id));
  return {
    total: trouves.length,
    clients: visibles.map((c) => {
      const courant = abonnementCourant(abonnements.filter((a) => a.clientId === c.id));
      return { ...c, photo: photos.get(c.id) ?? null, abonnement: courant && { ...courant, statut: statutReel(courant) } };
    }),
  };
}

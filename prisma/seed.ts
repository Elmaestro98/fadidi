/**
 * Jeu de démonstration (lot 3) : remplit un restaurant existant avec 60 jours d'activité réaliste,
 * pour développer le tableau de bord (lot 7), les listes et les exports sans saisir à la main.
 *
 *   npm run prisma -- db seed                         # restaurant « chez-fatou », 40 clients
 *   SEED_RESTAURANT=mon-slug SEED_CLIENTS=1000 npm run prisma -- db seed   # test de charge (cahier 7.1)
 *
 * Le restaurant doit exister avec son gérant (npm run acces -- restaurant / role). Les clients et serveurs
 * de démonstration n'ont pas de compte Clerk (clerkUserId « demo_… ») : ils ne peuvent pas se connecter.
 * Aucune suppression (règle absolue 5) : le script refuse de tourner deux fois sur le même restaurant.
 * Les données sont toujours les mêmes d'une fois sur l'autre (générateur pseudo-aléatoire à graine fixe).
 */
import {
  Creneau,
  ModeRepas,
  MoyenPaiement,
  MotifFermeture,
  NaturePaiement,
  OrigineFermeture,
  Prisma,
  Role,
  StatutAbonnement,
  StatutFermeture,
  TypeFormule,
} from "@prisma/client";
import { db } from "@/lib/db";
import { ajouterJours, aujourdhui, jour } from "@/lib/dates";
import { calculerDateFin, fermeturePourJour, type FermetureCalcul } from "@/lib/fermetures/calcul";

if (process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production") {
  throw new Error("Refusé : le jeu de démonstration ne tourne jamais en production.");
}

const SLUG = process.env.SEED_RESTAURANT ?? "chez-fatou";
const NB_CLIENTS = Number(process.env.SEED_CLIENTS ?? 40);
const JOURS_HISTORIQUE = 60;
/** Décalage des numéros de démonstration propre à chaque restaurant, pour ne pas en réutiliser deux fois. */
const plageTelephone = (restaurantId: string) => ([...restaurantId].reduce((somme, c) => somme + c.charCodeAt(0), 0) % 90) * 10_000;

// ── Générateur pseudo-aléatoire à graine fixe (mulberry32) ─────────────────
let graine = 20261222;
function hasard(): number {
  graine = (graine + 0x6d2b79f5) | 0;
  let t = graine;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (min: number, max: number) => min + Math.floor(hasard() * (max - min + 1));
const choisir = <T>(liste: readonly T[]) => liste[Math.floor(hasard() * liste.length)];
const id = (prefixe: string, n: number) => `${prefixe}_${String(n).padStart(4, "0")}`;

const PRENOMS = ["Awa", "Fatou", "Moussa", "Mamadou", "Aminata", "Ibrahima", "Khady", "Ousmane", "Aïssatou", "Cheikh", "Ndeye", "Abdoulaye", "Mariama", "Modou", "Coumba", "Babacar", "Seynabou", "Pape", "Astou", "Lamine"];
const NOMS = ["Diop", "Ndiaye", "Fall", "Sarr", "Gueye", "Ba", "Sow", "Diallo", "Faye", "Mbaye", "Cissé", "Kane", "Seck", "Diouf", "Thiam", "Sy", "Niang", "Camara"];

/** Heure du repas selon le créneau : 12 h – 14 h 30 ou 19 h 30 – 21 h 30. */
function heureRepas(date: Date, creneau: Creneau): Date {
  const minutes = creneau === Creneau.MIDI ? entre(12 * 60, 14 * 60 + 30) : entre(19 * 60 + 30, 21 * 60 + 30);
  return new Date(jour(date).getTime() + minutes * 60_000);
}

async function main() {
  const restaurant = await db.restaurant.findUnique({ where: { slug: SLUG } });
  if (!restaurant) throw new Error(`Restaurant « ${SLUG} » introuvable : créez-le d'abord avec npm run acces -- restaurant "<nom>".`);
  if (await db.formule.count({ where: { restaurantId: restaurant.id } })) {
    throw new Error(`« ${restaurant.nom} » a déjà des formules : le jeu de démonstration ne tourne qu'une fois (aucune suppression).`);
  }
  const gerant = await db.membre.findFirst({ where: { restaurantId: restaurant.id, role: Role.GERANT, actif: true } });
  if (!gerant) throw new Error(`« ${restaurant.nom} » n'a pas de gérant : npm run acces -- role <email> GERANT.`);

  const r = restaurant.id;
  const gerantId = gerant.utilisateurId;
  const auj = aujourdhui();
  console.log(`Remplissage de « ${restaurant.nom} » : ${NB_CLIENTS} clients, ${JOURS_HISTORIQUE} jours…`);

  // ── Serveurs de démonstration ────────────────────────────────────────────
  const serveurs = await Promise.all(
    ["Moussa Diop (démo)", "Khady Fall (démo)"].map((nom, i) =>
      db.utilisateur.create({
        data: { clerkUserId: id(`demo_serveur_${r}`, i), nom, membres: { create: { restaurantId: r, role: Role.SERVEUR } } },
      }),
    ),
  );
  const serveurIds = [...serveurs.map((s) => s.id), gerantId];

  // ── Formules (dont une version archivée, règle absolue 6) ────────────────
  const famille20 = `famille_20_${r}`;
  await db.formule.create({
    data: { restaurantId: r, familleId: famille20, version: 1, nom: "20 repas midi", type: TypeFormule.NOMBRE_REPAS, prixFcfa: 22_000, nombreRepas: 20, dureeJours: 60, creneaux: [Creneau.MIDI], archiveeLe: ajouterJours(auj, -45), createdAt: ajouterJours(auj, -120) },
  });
  const formules = await Promise.all([
    db.formule.create({ data: { restaurantId: r, familleId: famille20, version: 2, nom: "20 repas midi", type: TypeFormule.NOMBRE_REPAS, prixFcfa: 25_000, nombreRepas: 20, dureeJours: 60, creneaux: [Creneau.MIDI], createdAt: ajouterJours(auj, -45) } }),
    db.formule.create({ data: { restaurantId: r, familleId: `famille_mois_${r}`, nom: "Mois illimité midi", type: TypeFormule.DUREE, prixFcfa: 40_000, dureeJours: 30, creneaux: [Creneau.MIDI], createdAt: ajouterJours(auj, -120) } }),
    db.formule.create({ data: { restaurantId: r, familleId: `famille_40_${r}`, nom: "40 repas midi et soir", type: TypeFormule.NOMBRE_REPAS, prixFcfa: 45_000, nombreRepas: 40, dureeJours: 60, maxParJour: 2, creneaux: [Creneau.MIDI, Creneau.SOIR], createdAt: ajouterJours(auj, -120) } }),
  ]);

  // ── Fermetures : une passée (midi seul), une à venir (journée), une fête proposée non confirmée ──
  const fermetures = await Promise.all([
    db.fermeture.create({ data: { restaurantId: r, dateDebut: ajouterJours(auj, -18), dateFin: ajouterJours(auj, -17), creneaux: [Creneau.MIDI], motif: MotifFermeture.TRAVAUX, precision: "Peinture de la salle", saisieParId: gerantId } }),
    db.fermeture.create({ data: { restaurantId: r, dateDebut: ajouterJours(auj, 3), dateFin: ajouterJours(auj, 3), creneaux: [Creneau.MIDI, Creneau.SOIR], motif: MotifFermeture.FETE_RELIGIEUSE, precision: "Fête religieuse (démo)", origine: OrigineFermeture.FETE_PROPOSEE, saisieParId: gerantId } }),
    db.fermeture.create({ data: { restaurantId: r, dateDebut: ajouterJours(auj, 10), dateFin: ajouterJours(auj, 10), creneaux: [Creneau.MIDI, Creneau.SOIR], motif: MotifFermeture.FETE_NATIONALE, precision: "Fête nationale (démo)", origine: OrigineFermeture.FETE_PROPOSEE, statut: StatutFermeture.PROPOSEE } }),
  ]);
  const confirmees: FermetureCalcul[] = fermetures.filter((f) => f.statut === StatutFermeture.CONFIRMEE);

  // ── Clients, abonnements, repas, paiements ────────────────────────────────
  const repas: Prisma.RepasCreateManyInput[] = [];
  const paiements: Prisma.PaiementCreateManyInput[] = [];
  const prolongations: Prisma.ProlongationCreateManyInput[] = [];
  let nbAbonnements = 0;

  for (let n = 0; n < NB_CLIENTS; n++) {
    const client = await db.utilisateur.create({
      data: {
        clerkUserId: id(`demo_client_${r}`, n),
        nom: `${choisir(PRENOMS)} ${choisir(NOMS)}`,
        // Numéros fictifs de la plage 70 000 xx xx, jamais contactés (aucun SMS ni WhatsApp en démonstration).
        telephone: `+22170${String(1_000_000 + plageTelephone(r) + n).padStart(7, "0")}`,
        membres: { create: { restaurantId: r, role: Role.CLIENT, createdAt: ajouterJours(auj, -entre(5, 90)) } },
      },
    });

    // La plupart ont un abonnement en cours ; un sur quatre en a eu un autre avant, déjà terminé.
    const nbAbos = hasard() < 0.25 ? 2 : 1;
    let debut = ajouterJours(auj, -entre(1, JOURS_HISTORIQUE - 5));
    if (nbAbos === 2) debut = ajouterJours(debut, -entre(25, 40));

    for (let k = 0; k < nbAbos; k++) {
      const formule = choisir(formules);
      const { dateFin, joursParFermeture } = calculerDateFin({ dateDebut: debut, dureeJours: formule.dureeJours, creneaux: formule.creneaux, fermetures: confirmees });

      const abonnementId = id(`demo_abo_${r}`, nbAbonnements++);
      let restants = formule.nombreRepas;
      const consommation = 0.55 + hasard() * 0.4; // assiduité du client
      const repasDuClient: Prisma.RepasCreateManyInput[] = [];

      for (let d = jour(debut); d <= dateFin && d < auj; d = ajouterJours(d, 1)) {
        let servisCeJour = 0;
        for (const creneau of formule.creneaux) {
          if (restants === 0 || servisCeJour >= formule.maxParJour) break;
          if (fermeturePourJour(d, [creneau], confirmees)) continue; // restaurant fermé sur ce créneau
          if (hasard() > consommation) continue;
          repasDuClient.push({
            restaurantId: r,
            abonnementId,
            clientId: client.id,
            serveurId: choisir(serveurIds),
            dateHeure: heureRepas(d, creneau),
            creneau,
            mode: hasard() < 0.05 ? ModeRepas.MANUEL : ModeRepas.SCAN,
          });
          servisCeJour++;
          if (restants !== null) restants--;
        }
      }

      const statut = restants === 0 ? StatutAbonnement.EPUISE : dateFin < auj ? StatutAbonnement.EXPIRE : StatutAbonnement.ACTIF;
      await db.abonnement.create({
        data: {
          id: abonnementId,
          restaurantId: r,
          clientId: client.id,
          formuleId: formule.id,
          nomFormule: formule.nom,
          type: formule.type,
          prixFcfa: formule.prixFcfa,
          nombreRepas: formule.nombreRepas,
          dureeJours: formule.dureeJours,
          maxParJour: formule.maxParJour,
          creneaux: formule.creneaux,
          dateDebut: debut,
          dateFin,
          repasRestants: restants,
          statut,
          venduParId: gerantId,
          createdAt: heureRepas(debut, Creneau.MIDI),
        },
      });
      repas.push(...repasDuClient);
      paiements.push({
        restaurantId: r,
        abonnementId,
        montantFcfa: formule.prixFcfa,
        moyen: choisir([MoyenPaiement.WAVE, MoyenPaiement.WAVE, MoyenPaiement.ORANGE_MONEY, MoyenPaiement.ESPECES]),
        encaisseParId: gerantId,
        payeLe: heureRepas(debut, Creneau.MIDI),
      });
      // Trace des jours ajoutés par les fermetures déjà connues à la vente (cahier 5.6).
      let fin = ajouterJours(debut, formule.dureeJours - 1);
      for (const [fermetureId, jours] of joursParFermeture) {
        prolongations.push({ restaurantId: r, abonnementId, fermetureId, joursAjoutes: jours, ancienneFin: fin, nouvelleFin: ajouterJours(fin, jours) });
        fin = ajouterJours(fin, jours);
      }

      debut = ajouterJours(dateFin, entre(1, 4)); // le renouvellement suit de quelques jours
      if (debut >= auj) break;
    }
  }

  await db.repas.createMany({ data: repas });
  await db.paiement.createMany({ data: paiements });
  await db.prolongation.createMany({ data: prolongations });

  // ── Gestes du gérant : un repas rendu, un abonnement annulé et remboursé ─
  const premierRepas = await db.repas.findFirst({ where: { restaurantId: r }, orderBy: { dateHeure: "desc" } });
  if (premierRepas) {
    await db.$transaction([
      db.correction.create({ data: { restaurantId: r, abonnementId: premierRepas.abonnementId, auteurId: gerantId, variation: 1, motif: "Repas scanné deux fois par erreur", repasId: premierRepas.id } }),
      db.abonnement.updateMany({ where: { id: premierRepas.abonnementId, repasRestants: { not: null } }, data: { repasRestants: { increment: 1 } } }),
      // Un abonnement épuisé redevient actif s'il n'est pas encore arrivé à sa date de fin.
      db.abonnement.updateMany({ where: { id: premierRepas.abonnementId, statut: StatutAbonnement.EPUISE, dateFin: { gte: auj } }, data: { statut: StatutAbonnement.ACTIF } }),
    ]);
  }
  const aAnnuler = await db.abonnement.findFirst({ where: { restaurantId: r, statut: StatutAbonnement.ACTIF, type: TypeFormule.DUREE } });
  if (aAnnuler) {
    await db.$transaction([
      db.abonnement.update({ where: { id: aAnnuler.id }, data: { statut: StatutAbonnement.ANNULE, annuleLe: new Date(), annuleParId: gerantId, motifAnnulation: "Déménagement du client" } }),
      db.paiement.create({ data: { restaurantId: r, abonnementId: aAnnuler.id, montantFcfa: 20_000, nature: NaturePaiement.REMBOURSEMENT, moyen: MoyenPaiement.WAVE, encaisseParId: gerantId } }),
    ]);
  }

  // ── Statistiques journalières, recalculées à partir des tables sources ───
  const stats = new Map<number, { repas: number; encaissementsFcfa: number; nouveauxAbonnes: number }>();
  const ligne = (d: Date) => {
    const cle = jour(d).getTime();
    if (!stats.has(cle)) stats.set(cle, { repas: 0, encaissementsFcfa: 0, nouveauxAbonnes: 0 });
    return stats.get(cle)!;
  };
  for (const x of repas) ligne(x.dateHeure as Date).repas++;
  for (const p of await db.paiement.findMany({ where: { restaurantId: r } })) {
    ligne(p.payeLe).encaissementsFcfa += p.nature === NaturePaiement.ENCAISSEMENT ? p.montantFcfa : -p.montantFcfa;
  }
  for (const a of await db.abonnement.findMany({ where: { restaurantId: r }, select: { createdAt: true } })) ligne(a.createdAt).nouveauxAbonnes++;
  await db.statJournaliere.createMany({ data: [...stats].map(([cle, s]) => ({ restaurantId: r, jour: new Date(cle), ...s })) });

  await db.journalAudit.create({
    data: { restaurantId: r, action: "demo.rempli", cible: `Restaurant:${r}`, apres: { clients: NB_CLIENTS, abonnements: nbAbonnements, repas: repas.length } },
  });

  console.log(
    `Terminé : ${NB_CLIENTS} clients, ${nbAbonnements} abonnements, ${repas.length} repas, ${paiements.length} paiements, ` +
      `${fermetures.length} fermetures, ${prolongations.length} prolongations, ${stats.size} jours de statistiques.`,
  );
}

main()
  .catch((erreur: unknown) => {
    console.error(erreur instanceof Error ? erreur.message : erreur);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

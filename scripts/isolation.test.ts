import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Prisma, PrismaClient, Role } from "@prisma/client";
import { ajouterJours, aujourdhui } from "@/lib/dates";

/*
 * npm run test:isolation — un gérant du restaurant B essaie de lire et de modifier les données du
 * restaurant A (règle absolue 1, cahier section 7).
 *
 * Le test se sert de la vraie base, mais tout se passe dans UNE transaction annulée à la fin : les deux
 * restaurants fictifs n'existent jamais pour les autres et rien n'est gardé. Clerk et Redis ne sont pas appelés.
 */

/** Lancée à la fin, exprès, pour que la base annule tout. */
class ToutAnnuler extends Error {}

/** Le code de l'application ouvre ses propres transactions : ici, elles entrent dans la nôtre. */
function dansLaTransaction(tx: Prisma.TransactionClient): PrismaClient {
  const faux: PrismaClient = new Proxy(tx as PrismaClient, {
    get(cible, nom) {
      if (nom === "$transaction") return (travail: unknown) => (typeof travail === "function" ? travail(faux) : Promise.all(travail as Promise<unknown>[]));
      return Reflect.get(cible, nom);
    },
  });
  return faux;
}

async function creerRestaurant(tx: Prisma.TransactionClient, nom: string) {
  const code = randomUUID();
  const restaurant = await tx.restaurant.create({ data: { nom, slug: `isolation-${code}`, clerkOrgId: `isolation_${code}` } });
  const formule = await tx.formule.create({
    data: { restaurantId: restaurant.id, familleId: code, nom: `Formule ${nom}`, type: "NOMBRE_REPAS", prixFcfa: 25_000, nombreRepas: 20, dureeJours: 60, maxParJour: 2, creneaux: ["MIDI", "SOIR"] },
  });
  return { ...restaurant, formule };
}
type RestaurantTest = Awaited<ReturnType<typeof creerRestaurant>>;

const creerPersonne = (tx: Prisma.TransactionClient, nom: string) => tx.utilisateur.create({ data: { clerkUserId: `isolation_${randomUUID()}`, nom } });

const rattacher = (tx: Prisma.TransactionClient, utilisateurId: string, restaurantId: string, role: Role, createdAt = new Date()) =>
  tx.membre.create({ data: { utilisateurId, restaurantId, role, createdAt } });

async function abonner(tx: Prisma.TransactionClient, r: RestaurantTest, clientId: string, vendeurId: string, montantFcfa: number) {
  const auj = aujourdhui();
  const abonnement = await tx.abonnement.create({
    data: {
      restaurantId: r.id, clientId, formuleId: r.formule.id, nomFormule: r.formule.nom, type: "NOMBRE_REPAS", prixFcfa: montantFcfa, nombreRepas: 20, repasRestants: 20,
      dureeJours: 60, maxParJour: 2, creneaux: ["MIDI", "SOIR"], dateDebut: auj, dateFin: ajouterJours(auj, 5), venduParId: vendeurId,
    },
  });
  await tx.paiement.create({ data: { restaurantId: r.id, abonnementId: abonnement.id, montantFcfa, moyen: "ESPECES", encaisseParId: vendeurId } });
  return abonnement;
}

test("un restaurant ne voit ni ne modifie les données d'un autre", { timeout: 180_000 }, async (t) => {
  assert.ok(!process.env.CLERK_SECRET_KEY?.startsWith("sk_live_"), "Ce test ne se lance pas avec les clés de production.");
  const base = new PrismaClient();
  try {
    await base.$transaction(
      async (tx) => {
        // Avant de charger le code de l'application : lib/db.ts reprend ce client au lieu d'en créer un.
        (globalThis as unknown as { prisma?: PrismaClient }).prisma = dansLaTransaction(tx);
        const { compterAbonnes, listerAbonnes, listerExpirant } = await import("@/lib/abonnements/liste");
        const { lireAccueil, lireHistorique } = await import("@/lib/abonnements/client");
        const { enregistrerVente, lireFermeturesAVenir, lireRenouvellement } = await import("@/lib/abonnements/vente");
        const { corrigerCompteur } = await import("@/lib/abonnements/correction");
        const { bloquerTelephones, changerNumeros } = await import("@/lib/abonnements/compte-client");
        const { compteOuvertAilleurs } = await import("@/lib/auth/jetons");
        const { modifierFermeture, rouvrir } = await import("@/lib/fermetures/service");
        const { retirerAcces } = await import("@/lib/personnel/service");
        const { annulerRepas } = await import("@/lib/scan/annulation");
        const { chercherClients } = await import("@/lib/scan/clients");
        const { refuserCodeUtilise, validerRepas } = await import("@/lib/scan/decompte");
        const { lireTableau } = await import("@/lib/stats/tableau");

        const auj = aujourdhui();
        const a = await creerRestaurant(tx, "Isolation A");
        const b = await creerRestaurant(tx, "Isolation B");
        const gerantA = await creerPersonne(tx, "Gérant A");
        const gerantB = await creerPersonne(tx, "Gérant B");
        const serveurA = await creerPersonne(tx, "Serveur A");
        const clientA = await creerPersonne(tx, "Client de A");
        const partage = await creerPersonne(tx, "Client des deux");
        await rattacher(tx, gerantA.id, a.id, "GERANT");
        await rattacher(tx, gerantB.id, b.id, "GERANT");
        const membreServeur = await rattacher(tx, serveurA.id, a.id, "SERVEUR");
        await rattacher(tx, clientA.id, a.id, "CLIENT");
        // Inscrit chez A la veille, puis chez B.
        await rattacher(tx, partage.id, a.id, "CLIENT", ajouterJours(auj, -1));
        await rattacher(tx, partage.id, b.id, "CLIENT");

        const aboA = await abonner(tx, a, clientA.id, gerantA.id, 25_000);
        const aboPartageA = await abonner(tx, a, partage.id, gerantA.id, 25_000);
        const aboPartageB = await abonner(tx, b, partage.id, gerantB.id, 1_000);
        const jetonQr = `isolation:${randomUUID()}`;
        const servir = (abonnementId: string, clientId: string, jeton?: string) =>
          tx.repas.create({ data: { restaurantId: a.id, abonnementId, clientId, serveurId: serveurA.id, creneau: "MIDI", mode: jeton ? "SCAN" : "MANUEL", jetonQr: jeton } });
        const repasA = await servir(aboA.id, clientA.id, jetonQr);
        await servir(aboPartageA.id, partage.id);
        const dansDixJours = ajouterJours(auj, 10);
        const fermetureA = await tx.fermeture.create({ data: { restaurantId: a.id, dateDebut: dansDixJours, dateFin: dansDixJours, creneaux: ["MIDI", "SOIR"], motif: "TRAVAUX", saisieParId: gerantA.id } });

        const chezB = { restaurantId: b.id, auteurId: gerantB.id };
        const toutVoir = { filtre: "all", recherche: "", page: 1 } as const;
        const ids = (lignes: { id: string }[]) => lignes.map((l) => l.id).sort();

        // Sans ce contrôle, des fonctions qui ne renvoient jamais rien feraient réussir tout le reste.
        await t.test("témoin : A voit bien ses propres données", async () => {
          assert.deepEqual(ids((await listerAbonnes(a.id, toutVoir)).lignes), [clientA.id, partage.id].sort());
          assert.equal((await lireFermeturesAVenir(a.id)).length, 1);
          const tableau = await lireTableau(a.id);
          assert.equal(tableau.servisAujourdhui, 2);
          assert.equal(tableau.paiements.total, 50_000);
          assert.equal(tableau.surveillance.length, 1);
        });

        await t.test("lecture : liste des abonnés et recherche du serveur", async () => {
          const { lignes } = await listerAbonnes(b.id, toutVoir);
          assert.deepEqual(ids(lignes), [partage.id]);
          assert.equal(lignes[0].abonnement?.id, aboPartageB.id);
          assert.equal((await listerAbonnes(b.id, { ...toutVoir, recherche: "Client de A" })).total, 0);
          assert.equal((await compterAbonnes(b.id)).actifs, 1);
          assert.deepEqual(ids(await listerExpirant(b.id, 10)), [aboPartageB.id]);
          assert.equal((await chercherClients(b.id, "Client de A")).total, 0);
          assert.equal((await chercherClients(b.id, "")).total, 0, "aucun repas servi chez B");
        });

        await t.test("lecture : tableau de bord, argent et fermetures", async () => {
          const tableau = await lireTableau(b.id);
          assert.equal(tableau.servisAujourdhui, 0);
          assert.equal(tableau.paiements.total, 1_000);
          assert.deepEqual(tableau.derniers, []);
          assert.deepEqual(tableau.surveillance, []);
          assert.deepEqual(tableau.heures, []);
          assert.deepEqual(await lireFermeturesAVenir(b.id), []);
        });

        await t.test("lecture : fiche d'un client commun aux deux", async () => {
          const accueil = await lireAccueil(partage.id, b.id);
          assert.deepEqual(ids(accueil.actifs), [aboPartageB.id]);
          assert.deepEqual(accueil.fermetures, []);
          const historique = await lireHistorique(partage.id, [b.id], new Date(Date.UTC(auj.getUTCFullYear(), auj.getUTCMonth(), 1)));
          assert.deepEqual(historique.repas, []);
          assert.deepEqual(historique.paiements.map((p) => p.montantFcfa), [1_000]);
          assert.equal(await lireRenouvellement(b.id, clientA.id, ""), null);
        });

        await t.test("écriture : scan, annulation et correction", async () => {
          const scan = await validerRepas({ restaurant: b, serveurId: gerantB.id, client: clientA, mode: "MANUEL" });
          assert.deepEqual({ ok: scan.ok, motif: scan.ok ? null : scan.motif }, { ok: false, motif: "aucun" });
          const code = await refuserCodeUtilise(jetonQr, b.id, "Client");
          assert.equal(code.ok ? "accepté" : code.quand, undefined);
          assert.equal(await annulerRepas({ restaurantId: b.id, serveurId: serveurA.id, repasId: repasA.id, motif: "test" }), "impossible");
          assert.equal(await corrigerCompteur({ ...chezB, cle: randomUUID(), abonnementId: aboA.id, variation: 5, motif: "test" }), null);
        });

        await t.test("écriture : vente, fermetures et équipe", async () => {
          const vente = { cle: randomUUID(), restaurantId: b.id, vendeurId: gerantB.id, clientId: partage.id, moyen: "ESPECES", reference: null, debut: "aujourdhui" } as const;
          assert.deepEqual(await enregistrerVente({ ...vente, formuleId: a.formule.id }), { ok: false, raison: "formuleRetiree" });
          const saisie = { dateDebut: auj, dateFin: auj, creneaux: ["MIDI" as const], motif: "AUTRE" as const, precision: null };
          assert.deepEqual(await modifierFermeture(chezB, fermetureA.id, saisie), { ok: false, raison: "introuvable" });
          assert.deepEqual(await rouvrir(chezB, fermetureA.id), { ok: false, raison: "introuvable" });
          assert.equal(await retirerAcces({ restaurant: b, auteurId: gerantB.id }, membreServeur.id), false);
        });

        await t.test("compte : seul le premier restaurant du client peut y toucher", async () => {
          const numeros = { telephone: "+221700000000", telephone2: null };
          for (const clientId of [clientA.id, partage.id]) {
            assert.equal(await changerNumeros({ ...chezB, clientId }, numeros), "protege");
            assert.equal(await bloquerTelephones({ ...chezB, clientId }), "protege");
          }
          assert.equal(await compteOuvertAilleurs(partage.id, b.id), true);
          assert.equal(await compteOuvertAilleurs(partage.id, a.id), false);
        });

        await t.test("à la fin, rien n'a bougé chez A", async () => {
          for (const avant of [aboA, aboPartageA]) assert.deepEqual(await tx.abonnement.findUniqueOrThrow({ where: { id: avant.id } }), avant);
          assert.deepEqual(await tx.fermeture.findUniqueOrThrow({ where: { id: fermetureA.id } }), fermetureA);
          assert.equal((await tx.membre.findUniqueOrThrow({ where: { id: membreServeur.id } })).actif, true);
          assert.equal(await tx.correction.count({ where: { restaurantId: a.id } }), 0);
          assert.equal(await tx.repas.count({ where: { restaurantId: a.id } }), 2);
        });

        throw new ToutAnnuler();
      },
      { maxWait: 30_000, timeout: 150_000 },
    );
  } catch (erreur) {
    if (!(erreur instanceof ToutAnnuler)) throw erreur;
  } finally {
    await base.$disconnect();
  }
});

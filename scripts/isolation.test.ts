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
        const { copierMenu, enregistrerMenu, enregistrerPlat, lireMenus, lirePlats, lirePlatsPrecedents, marquerEpuise, retirerPlat } = await import("@/lib/menu/service");
        const { changerPhotoClient, lirePhotoClient, peutVoirPhoto } = await import("@/lib/abonnements/photo-client");
        const { annulerChoix, choisir, lireChoixDuJour } = await import("@/lib/menu/choix-service");
        const { annulerAbonnement } = await import("@/lib/abonnements/annulation");
        const { remettreClient, retirerClient } = await import("@/lib/abonnements/retrait");
        const { annulerPeriode, enregistrerPeriode, lirePeriodeDuJour } = await import("@/lib/ramadan/service");
        const { HORAIRES_RAMADAN } = await import("@/lib/ramadan/regles");
        const { ajouterVisite, lireRestaurantPublic, lireVisites, lireVitrine } = await import("@/lib/public/restaurant");
        const { compterFinsProches, lireBilan, lireMenusManquants } = await import("@/lib/notifications/gerants");
        const { lireDestinataires } = await import("@/lib/notifications/menu");
        const { doitEncore, encaisserReste, lireDettes } = await import("@/lib/abonnements/encaissement");
        const { arreterPause, mettreClientEnPause, mettreEnPause, verifierPause } = await import("@/lib/abonnements/pause");
        const { enregistrerVisuel, lireVisuels } = await import("@/lib/menu/visuels");
        const { lireReprises, reprendreAbonnement } = await import("@/lib/abonnements/reprise");
        const { lireRappels } = await import("@/lib/notifications/rappels");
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

        const platA = await tx.plat.create({ data: { restaurantId: a.id, nom: "Plat de A" } });
        const menuA = await tx.menuDuJour.create({ data: { restaurantId: a.id, jour: auj, creneau: "MIDI" } });
        const platDuMenuA = await tx.platDuMenu.create({ data: { restaurantId: a.id, menuId: menuA.id, platId: platA.id } });

        const demain = ajouterJours(auj, 1);
        const menuDemainA = await tx.menuDuJour.create({ data: { restaurantId: a.id, jour: demain, creneau: "MIDI" } });
        const platDemainA = await tx.platDuMenu.create({ data: { restaurantId: a.id, menuId: menuDemainA.id, platId: platA.id } });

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

        await t.test("menu : plats et menus de l'autre restaurant", async () => {
          assert.equal((await lireMenus(a.id, auj, auj)).length, 1, "témoin : A voit son menu");
          assert.deepEqual(await lirePlats(b.id), []);
          assert.deepEqual(await lireMenus(b.id, auj, auj), []);
          assert.deepEqual(await lirePlatsPrecedents(b.id, ajouterJours(auj, 1), "MIDI"), []);
          assert.equal(await enregistrerMenu({ restaurantId: b.id, jour: auj, creneau: "MIDI", platIds: [platA.id] }), "platRetire");
          assert.equal(await copierMenu(b.id, { jour: auj, creneau: "MIDI" }, [{ jour: demain, creneau: "SOIR" }]), 0, "B ne copie pas le menu de A");
          assert.equal(await enregistrerPlat(b.id, platA.id, { nom: "Changé par B", description: null }), "introuvable");
          assert.equal(await retirerPlat(b.id, platA.id), false);
          assert.equal(await marquerEpuise(b.id, platDuMenuA.id, true), false);
        });

        await t.test("choix d'un plat : chacun le sien, dans ses restaurants", async () => {
          assert.deepEqual(await choisir(clientA.id, [b.id], platDemainA.id), { ok: false, raison: "introuvable" });
          assert.deepEqual(await choisir(clientA.id, [a.id], platDemainA.id), { ok: true, restaurantId: a.id }, "témoin : le client de A peut choisir");
          assert.deepEqual(await lireChoixDuJour(a.id, clientA.id, demain), [{ creneau: "MIDI", plat: "Plat de A" }]);
          assert.deepEqual(await lireChoixDuJour(b.id, clientA.id, demain), []);
          assert.deepEqual(await annulerChoix(partage.id, menuDemainA.id), { ok: false, raison: "introuvable" });
          assert.equal(await tx.choixPlat.count({ where: { restaurantId: a.id } }), 1);
        });

        await t.test("page publique : seulement si elle est en ligne, sans rien de l'autre", async () => {
          assert.equal(await lireRestaurantPublic(a.slug), null, "hors ligne au départ");
          await tx.restaurant.updateMany({ where: { id: { in: [a.id, b.id] } }, data: { pagePublique: true } });
          const [vuA, vuB] = [await lireRestaurantPublic(a.slug), await lireRestaurantPublic(b.slug)];
          assert.ok(vuA && vuB);
          assert.deepEqual(Object.keys(vuA).sort(), ["adresse", "horaires", "id", "logoUrl", "nom", "slug", "whatsapp"], "aucune donnée privée");
          assert.ok((await lireVitrine(vuA)).menus.length > 0, "témoin : A a un menu");
          assert.deepEqual((await lireVitrine(vuB)).menus, []);
          await ajouterVisite(a.id, "IMAGE");
          await ajouterVisite(a.id, "IMAGE");
          await ajouterVisite(a.id, "LIEN");
          assert.deepEqual(await lireVisites(a.id), { total: 3, image: 2 });
          assert.deepEqual(await lireVisites(b.id), { total: 0, image: 0 });
          await tx.restaurant.update({ where: { id: a.id }, data: { statut: "SUSPENDU" } });
          assert.equal(await lireRestaurantPublic(a.slug), null, "suspendu : page fermée");
          await tx.restaurant.update({ where: { id: a.id }, data: { statut: "ACTIF" } });
        });

        await t.test("photo d'un client : seulement son restaurant et lui-même", async () => {
          const photo = `${randomUUID()}.jpg`;
          assert.deepEqual(await changerPhotoClient({ restaurantId: a.id, auteurId: gerantA.id, clientId: clientA.id }, photo), { ancienne: null });
          assert.equal(await lirePhotoClient(a.id, clientA.id), photo, "témoin : A voit la photo");
          assert.equal(await peutVoirPhoto(photo, { restaurantId: a.id }), true);
          assert.equal(await peutVoirPhoto(photo, { utilisateurId: clientA.id }), true);
          assert.equal(await peutVoirPhoto(photo, { restaurantId: b.id }), false);
          assert.equal(await peutVoirPhoto(photo, { utilisateurId: partage.id }), false);
          assert.equal(await lirePhotoClient(b.id, clientA.id), null);
          assert.equal(await changerPhotoClient({ ...chezB, clientId: clientA.id }, null), "introuvable");
          // Client commun aux deux : la photo prise par B ne change rien chez A.
          await changerPhotoClient({ ...chezB, clientId: partage.id }, `${randomUUID()}.jpg`);
          assert.equal(await lirePhotoClient(a.id, partage.id), null);
        });

        await t.test("retirer un client : seulement les siens, jamais avec un abonnement en cours", async () => {
          assert.equal(await retirerClient({ ...chezB, clientId: clientA.id }), "introuvable");
          assert.equal(await retirerClient({ ...chezB, clientId: partage.id }), "enCours");
          assert.equal(await remettreClient({ ...chezB, clientId: clientA.id }), "introuvable");
          const libre = await creerPersonne(tx, "Client sans abonnement");
          await rattacher(tx, libre.id, a.id, "CLIENT");
          await rattacher(tx, libre.id, b.id, "CLIENT");
          assert.equal(await retirerClient({ ...chezB, clientId: libre.id }), "ok");
          assert.deepEqual(ids((await listerAbonnes(b.id, { ...toutVoir, filtre: "removed" })).lignes), [libre.id]);
          assert.ok(ids((await listerAbonnes(a.id, toutVoir)).lignes).includes(libre.id), "toujours client chez A");
          assert.equal(await remettreClient({ ...chezB, clientId: libre.id }), "ok");
          assert.ok(ids((await listerAbonnes(b.id, toutVoir)).lignes).includes(libre.id));
        });

        await t.test("annuler un abonnement : seulement les siens, sans rendre plus que payé", async () => {
          const demande = { ...chezB, motif: "test", montant: 0, moyen: "ESPECES" } as const;
          assert.equal(await annulerAbonnement({ ...demande, abonnementId: aboA.id }), "impossible");
          assert.equal(await annulerAbonnement({ ...demande, abonnementId: aboPartageB.id, montant: 1_001 }), "trop");
          assert.equal(await annulerAbonnement({ ...demande, abonnementId: aboPartageB.id, montant: 400 }), "ok", "témoin : B annule le sien");
          assert.equal(await annulerAbonnement({ ...demande, abonnementId: aboPartageB.id }), "impossible", "une seule fois");
          assert.equal((await lireTableau(b.id)).paiements.total, 600);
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

        await t.test("Ramadan : dates et horaires restent dans leur restaurant", async () => {
          const saisie = { debut: demain, fin: dansDixJours, horaires: HORAIRES_RAMADAN };
          await enregistrerPeriode({ restaurantId: a.id, auteurId: gerantA.id }, saisie);
          const deA = await lirePeriodeDuJour(a.id, demain);
          assert.ok(deA, "témoin : A voit la sienne");
          assert.equal(await lirePeriodeDuJour(a.id, auj), null, "pas encore commencée");
          assert.equal(await lirePeriodeDuJour(b.id, demain), null);
          await enregistrerPeriode(chezB, { ...saisie, fin: demain });
          await annulerPeriode(chezB, deA.id);
          assert.deepEqual(await lirePeriodeDuJour(a.id, demain), deA);
        });

        await t.test("rappels : la fermeture de A ne prévient que les clients de A, une fois", async () => {
          for (const id of [clientA.id, partage.id]) await tx.abonnementPush.create({ data: { utilisateurId: id, endpoint: `isolation:${randomUUID()}`, p256dh: "x", auth: "x" } });
          const seulB = await creerPersonne(tx, "Client de B seul");
          await rattacher(tx, seulB.id, b.id, "CLIENT");
          await abonner(tx, b, seulB.id, gerantB.id, 1_000);
          await tx.abonnementPush.create({ data: { utilisateurId: seulB.id, endpoint: `isolation:${randomUUID()}`, p256dh: "x", auth: "x" } });
          const apresDemain = ajouterJours(auj, 2);
          const fermeture = await tx.fermeture.create({ data: { restaurantId: a.id, dateDebut: apresDemain, dateFin: apresDemain, creneaux: ["MIDI"], motif: "TRAVAUX", saisieParId: gerantA.id } });
          const rappels = (await lireRappels(demain)).filter((r) => r.type === "fermeture" && r.fermetureId === fermeture.id);
          assert.deepEqual(rappels.map((r) => r.utilisateurId).sort(), [clientA.id, partage.id].sort());
          assert.ok(rappels.every((r) => r.restaurant.id === a.id));
        });

        await t.test("annonce du menu : seulement les abonnés du restaurant, sans ceux qui ont choisi", async () => {
          const service = { jour: demain, creneau: "MIDI" as const };
          const deA = await lireDestinataires(a.id, menuDemainA.id, service);
          const deB = await lireDestinataires(b.id, menuDemainA.id, service);
          assert.ok(deA.includes(partage.id), "témoin : abonné chez A, sans choix");
          assert.ok(!deA.includes(clientA.id), "a déjà choisi son plat");
          assert.ok(!deB.includes(clientA.id), "B ne prévient pas le client de A");
        });

        await t.test("notifications du gérant : seulement les chiffres de son restaurant", async () => {
          // Les abonnements d'essai finissent dans 5 jours : dans 2 jours, il en restera 3.
          const dansDeux = ajouterJours(auj, 2);
          const deB = await tx.abonnement.count({ where: { restaurantId: b.id, statut: "ACTIF", dateFin: ajouterJours(auj, 5) } });
          const fins = await compterFinsProches([b.id], dansDeux);
          assert.deepEqual([...fins.keys()], deB > 0 ? [b.id] : []);
          assert.ok((fins.get(b.id) ?? 0) <= deB, "aucun abonnement de A n'est compté");
          assert.equal((await lireBilan(a.id, auj)).repas, 2, "témoin : les repas de A");
          assert.equal((await lireBilan(b.id, auj)).repas, await tx.repas.count({ where: { restaurantId: b.id, corrections: { none: {} } } }));
          assert.equal((await lireMenusManquants([{ id: b.id, nom: "B", horaires: null }], ajouterJours(auj, 3))).size, 0, "les menus de A ne comptent pas pour B");
        });

        await t.test("reprise du cahier : jamais avec la formule d'un autre, et jamais comptée comme une vente", async () => {
          const client = await creerPersonne(tx, "Client du cahier");
          await rattacher(tx, client.id, b.id, "CLIENT");
          const debut = ajouterJours(auj, -10);
          const saisie = { restaurantId: b.id, auteurId: gerantB.id, clientId: client.id, nombreRepas: 20, repasRestants: 7, prixFcfa: 22_000, montantPaye: 10_000, dateDebut: debut, dateFin: ajouterJours(auj, 4), moyen: "AUTRE" as const };
          assert.deepEqual(await reprendreAbonnement({ ...saisie, cle: randomUUID(), formuleId: a.formule.id }), { ok: false, raison: "formuleRetiree" });

          const avant = await lireBilan(b.id, auj);
          const formuleB = await tx.formule.findFirstOrThrow({ where: { restaurantId: b.id, archiveeLe: null } });
          const cle = randomUUID();
          assert.equal((await reprendreAbonnement({ ...saisie, cle, formuleId: formuleB.id })).ok, true);
          assert.equal((await reprendreAbonnement({ ...saisie, cle, formuleId: formuleB.id })).ok, true, "double envoi");
          assert.deepEqual(await reprendreAbonnement({ ...saisie, cle: randomUUID(), formuleId: formuleB.id }), { ok: false, raison: "dejaEnCours" });
          assert.deepEqual(await lireBilan(b.id, auj), avant, "ni vente ni recette aujourd'hui");
          assert.equal((await tx.abonnement.findUniqueOrThrow({ where: { id: cle } })).repasRestants, 7);
          assert.equal((await lireReprises(b.id)).total, 1);
          assert.equal((await lireReprises(a.id)).total, 0);

          // Reste à payer : 12 000, visible et encaissable par B seulement.
          assert.equal((await lireDettes(b.id)).get(client.id), 12_000);
          assert.equal((await lireDettes(a.id)).has(client.id), false);
          assert.equal(await doitEncore(b.id, client.id), true);
          assert.equal(await doitEncore(a.id, client.id), false, "la dette chez B ne se voit pas chez A");
          const versement = { cle: randomUUID(), restaurantId: b.id, auteurId: gerantB.id, abonnementId: cle, montant: 5_000, moyen: "WAVE" as const, reference: null };
          assert.equal(await encaisserReste({ ...versement, restaurantId: a.id, auteurId: gerantA.id }), "impossible");
          assert.equal(await encaisserReste({ ...versement, montant: 12_001 }), "trop");
          assert.equal(await encaisserReste(versement), "ok");
          assert.equal(await encaisserReste(versement), "ok", "double envoi");
          assert.equal((await lireDettes(b.id)).get(client.id), 7_000);
        });

        await t.test("pause : seulement ses abonnements, et la date de fin revient si elle est annulée", async () => {
          const chezA = { restaurantId: a.id, auteurId: gerantA.id };
          const saisie = { dateDebut: auj, dateFin: ajouterJours(auj, 2), motif: "VOYAGE" as const };
          assert.deepEqual(await mettreEnPause(chezB, aboPartageA.id, saisie), { ok: false, raison: "introuvable" });
          assert.deepEqual(await mettreClientEnPause(chezB, clientA.id, saisie), { ok: false, raison: "introuvable" }, "client de A seulement");
          assert.deepEqual(await verifierPause(tx, { restaurantId: b.id, abonnementId: aboPartageA.id }, saisie), { ok: false, raison: "introuvable" });

          const client = await creerPersonne(tx, "Client en voyage");
          await rattacher(tx, client.id, b.id, "CLIENT");
          const abo = await abonner(tx, b, client.id, gerantB.id, 1_000);
          assert.deepEqual(await mettreEnPause(chezB, abo.id, saisie), { ok: true, dateFin: ajouterJours(auj, 8) });
          assert.deepEqual(await mettreEnPause(chezB, abo.id, saisie), { ok: false, raison: "deja" });
          const servirB = () => validerRepas({ restaurant: { id: b.id, horaires: null }, serveurId: gerantB.id, client, mode: "MANUEL" });
          const refus = await servirB();
          assert.equal(!refus.ok && refus.motif, "pause");

          const pause = await tx.pause.findFirstOrThrow({ where: { abonnementId: abo.id } });
          assert.equal(await arreterPause(chezA, pause.id, "annuler"), "introuvable");
          assert.equal(await arreterPause(chezB, pause.id, "annuler"), "ok");
          assert.equal(await arreterPause(chezB, pause.id, "annuler"), "introuvable", "double appui");
          assert.deepEqual((await tx.abonnement.findUniqueOrThrow({ where: { id: abo.id } })).dateFin, abo.dateFin);
          assert.equal(await tx.prolongation.count({ where: { pauseId: pause.id } }), 2, "rien n'est effacé");
          assert.equal((await servirB()).ok, true, "témoin : le client mange de nouveau");
          assert.deepEqual(await mettreEnPause(chezB, abo.id, saisie), { ok: false, raison: "repas" });

          // Demande d'un client qui a deux abonnements : les deux sont en pause, chacun une seule fois.
          const second = await abonner(tx, b, client.id, gerantB.id, 1_000);
          const plusTard = { ...saisie, dateDebut: demain, dateFin: ajouterJours(demain, 1) };
          assert.deepEqual(await mettreClientEnPause(chezB, client.id, plusTard), { ok: true, dateFin: ajouterJours(auj, 7) });
          assert.equal(await tx.pause.count({ where: { annuleeLe: null, abonnementId: { in: [abo.id, second.id] } } }), 2);
          assert.deepEqual(await mettreClientEnPause(chezB, client.id, plusTard), { ok: false, raison: "deja" });
        });

        await t.test("images du menu : chacun les siennes, 30 jours", async () => {
          const visuel = { jour: auj, creneau: "MIDI" as const, format: "statut" as const, modele: "liste" as const, legende: "Menu" };
          await tx.visuelMenu.create({ data: { ...visuel, modele: "photos", restaurantId: a.id, creeParId: gerantA.id, imageCle: "vieille", creeLe: ajouterJours(auj, -31) } });
          assert.deepEqual(await lireVisuels(a.id), [], "plus de 30 jours");
          assert.deepEqual(await enregistrerVisuel(b.id, gerantB.id, { ...visuel, imageCle: "b" }), [], "B n'efface pas l'image de A");
          assert.deepEqual(await enregistrerVisuel(a.id, gerantA.id, { ...visuel, imageCle: "a1" }), ["vieille"]);
          assert.deepEqual(await enregistrerVisuel(a.id, gerantA.id, { ...visuel, imageCle: "a2" }), ["a1"], "la même est remplacée");
          assert.deepEqual((await lireVisuels(a.id)).map((v) => v.imageCle), ["a2"]);
          assert.deepEqual((await lireVisuels(b.id)).map((v) => v.imageCle), ["b"]);
        });

        await t.test("à la fin, rien n'a bougé chez A", async () => {
          for (const avant of [aboA, aboPartageA]) assert.deepEqual(await tx.abonnement.findUniqueOrThrow({ where: { id: avant.id } }), avant);
          assert.deepEqual(await tx.fermeture.findUniqueOrThrow({ where: { id: fermetureA.id } }), fermetureA);
          assert.equal((await tx.membre.findUniqueOrThrow({ where: { id: membreServeur.id } })).actif, true);
          assert.deepEqual(await tx.plat.findUniqueOrThrow({ where: { id: platA.id } }), platA);
          assert.deepEqual(await tx.platDuMenu.findUniqueOrThrow({ where: { id: platDuMenuA.id } }), platDuMenuA);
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

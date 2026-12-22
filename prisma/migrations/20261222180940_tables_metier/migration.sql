-- CreateEnum
CREATE TYPE "TypeFormule" AS ENUM ('NOMBRE_REPAS', 'DUREE');

-- CreateEnum
CREATE TYPE "Creneau" AS ENUM ('MIDI', 'SOIR');

-- CreateEnum
CREATE TYPE "StatutAbonnement" AS ENUM ('ACTIF', 'EPUISE', 'EXPIRE', 'ANNULE');

-- CreateEnum
CREATE TYPE "ModeRepas" AS ENUM ('SCAN', 'MANUEL');

-- CreateEnum
CREATE TYPE "MoyenPaiement" AS ENUM ('ESPECES', 'WAVE', 'ORANGE_MONEY', 'AUTRE');

-- CreateEnum
CREATE TYPE "NaturePaiement" AS ENUM ('ENCAISSEMENT', 'REMBOURSEMENT');

-- CreateEnum
CREATE TYPE "MotifFermeture" AS ENUM ('FETE_RELIGIEUSE', 'FETE_NATIONALE', 'TRAVAUX', 'COUPURE', 'EVENEMENT_FAMILIAL', 'AUTRE');

-- CreateEnum
CREATE TYPE "OrigineFermeture" AS ENUM ('SAISIE', 'FETE_PROPOSEE');

-- CreateEnum
CREATE TYPE "StatutFermeture" AS ENUM ('PROPOSEE', 'CONFIRMEE', 'ANNULEE');

-- CreateTable
CREATE TABLE "Formule" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "familleId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "nom" TEXT NOT NULL,
    "type" "TypeFormule" NOT NULL,
    "prixFcfa" INTEGER NOT NULL,
    "nombreRepas" INTEGER,
    "dureeJours" INTEGER NOT NULL,
    "maxParJour" INTEGER NOT NULL DEFAULT 1,
    "creneaux" "Creneau"[],
    "archiveeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Formule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Abonnement" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "formuleId" TEXT NOT NULL,
    "nomFormule" TEXT NOT NULL,
    "type" "TypeFormule" NOT NULL,
    "prixFcfa" INTEGER NOT NULL,
    "nombreRepas" INTEGER,
    "dureeJours" INTEGER NOT NULL,
    "maxParJour" INTEGER NOT NULL,
    "creneaux" "Creneau"[],
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "repasRestants" INTEGER,
    "statut" "StatutAbonnement" NOT NULL DEFAULT 'ACTIF',
    "venduParId" TEXT NOT NULL,
    "annuleLe" TIMESTAMP(3),
    "annuleParId" TEXT,
    "motifAnnulation" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Abonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Repas" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "serveurId" TEXT NOT NULL,
    "dateHeure" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creneau" "Creneau" NOT NULL,
    "mode" "ModeRepas" NOT NULL,
    "appareilClientId" TEXT,
    "jetonQr" TEXT,

    CONSTRAINT "Repas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Correction" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "auteurId" TEXT NOT NULL,
    "variation" INTEGER NOT NULL,
    "motif" TEXT NOT NULL,
    "repasId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Correction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Paiement" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "montantFcfa" INTEGER NOT NULL,
    "nature" "NaturePaiement" NOT NULL DEFAULT 'ENCAISSEMENT',
    "moyen" "MoyenPaiement" NOT NULL,
    "reference" TEXT,
    "encaisseParId" TEXT NOT NULL,
    "payeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppareilClient" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "libelle" TEXT,
    "versionGraine" INTEGER NOT NULL DEFAULT 1,
    "derniereActiviteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoqueLe" TIMESTAMP(3),
    "revoqueParId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppareilClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbonnementPush" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "appareilClientId" TEXT,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "desactiveLe" TIMESTAMP(3),

    CONSTRAINT "AbonnementPush_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatJournaliere" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "repas" INTEGER NOT NULL DEFAULT 0,
    "encaissementsFcfa" INTEGER NOT NULL DEFAULT 0,
    "nouveauxAbonnes" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StatJournaliere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fermeture" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "creneaux" "Creneau"[],
    "motif" "MotifFermeture" NOT NULL,
    "precision" TEXT,
    "origine" "OrigineFermeture" NOT NULL DEFAULT 'SAISIE',
    "statut" "StatutFermeture" NOT NULL DEFAULT 'CONFIRMEE',
    "saisieParId" TEXT,
    "annuleLe" TIMESTAMP(3),
    "annuleParId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fermeture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prolongation" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "fermetureId" TEXT NOT NULL,
    "joursAjoutes" INTEGER NOT NULL,
    "ancienneFin" DATE NOT NULL,
    "nouvelleFin" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Prolongation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Formule_restaurantId_archiveeLe_idx" ON "Formule"("restaurantId", "archiveeLe");

-- CreateIndex
CREATE UNIQUE INDEX "Formule_restaurantId_familleId_version_key" ON "Formule"("restaurantId", "familleId", "version");

-- CreateIndex
CREATE INDEX "Abonnement_restaurantId_clientId_statut_idx" ON "Abonnement"("restaurantId", "clientId", "statut");

-- CreateIndex
CREATE INDEX "Abonnement_restaurantId_dateFin_idx" ON "Abonnement"("restaurantId", "dateFin");

-- CreateIndex
CREATE UNIQUE INDEX "Repas_jetonQr_key" ON "Repas"("jetonQr");

-- CreateIndex
CREATE INDEX "Repas_restaurantId_dateHeure_idx" ON "Repas"("restaurantId", "dateHeure");

-- CreateIndex
CREATE INDEX "Repas_abonnementId_dateHeure_idx" ON "Repas"("abonnementId", "dateHeure");

-- CreateIndex
CREATE INDEX "Repas_restaurantId_serveurId_dateHeure_idx" ON "Repas"("restaurantId", "serveurId", "dateHeure");

-- CreateIndex
CREATE INDEX "Correction_restaurantId_createdAt_idx" ON "Correction"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "Correction_abonnementId_idx" ON "Correction"("abonnementId");

-- CreateIndex
CREATE INDEX "Paiement_restaurantId_payeLe_idx" ON "Paiement"("restaurantId", "payeLe");

-- CreateIndex
CREATE INDEX "Paiement_abonnementId_idx" ON "Paiement"("abonnementId");

-- CreateIndex
CREATE INDEX "AppareilClient_utilisateurId_idx" ON "AppareilClient"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "AbonnementPush_endpoint_key" ON "AbonnementPush"("endpoint");

-- CreateIndex
CREATE INDEX "AbonnementPush_utilisateurId_idx" ON "AbonnementPush"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "StatJournaliere_restaurantId_jour_key" ON "StatJournaliere"("restaurantId", "jour");

-- CreateIndex
CREATE INDEX "Fermeture_restaurantId_dateDebut_idx" ON "Fermeture"("restaurantId", "dateDebut");

-- CreateIndex
CREATE INDEX "Prolongation_restaurantId_createdAt_idx" ON "Prolongation"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "Prolongation_abonnementId_idx" ON "Prolongation"("abonnementId");

-- CreateIndex
CREATE INDEX "Prolongation_fermetureId_idx" ON "Prolongation"("fermetureId");

-- AddForeignKey
ALTER TABLE "Formule" ADD CONSTRAINT "Formule_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_formuleId_fkey" FOREIGN KEY ("formuleId") REFERENCES "Formule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_venduParId_fkey" FOREIGN KEY ("venduParId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_annuleParId_fkey" FOREIGN KEY ("annuleParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repas" ADD CONSTRAINT "Repas_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repas" ADD CONSTRAINT "Repas_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repas" ADD CONSTRAINT "Repas_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repas" ADD CONSTRAINT "Repas_serveurId_fkey" FOREIGN KEY ("serveurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repas" ADD CONSTRAINT "Repas_appareilClientId_fkey" FOREIGN KEY ("appareilClientId") REFERENCES "AppareilClient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correction" ADD CONSTRAINT "Correction_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correction" ADD CONSTRAINT "Correction_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correction" ADD CONSTRAINT "Correction_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correction" ADD CONSTRAINT "Correction_repasId_fkey" FOREIGN KEY ("repasId") REFERENCES "Repas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_encaisseParId_fkey" FOREIGN KEY ("encaisseParId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppareilClient" ADD CONSTRAINT "AppareilClient_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppareilClient" ADD CONSTRAINT "AppareilClient_revoqueParId_fkey" FOREIGN KEY ("revoqueParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbonnementPush" ADD CONSTRAINT "AbonnementPush_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbonnementPush" ADD CONSTRAINT "AbonnementPush_appareilClientId_fkey" FOREIGN KEY ("appareilClientId") REFERENCES "AppareilClient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatJournaliere" ADD CONSTRAINT "StatJournaliere_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fermeture" ADD CONSTRAINT "Fermeture_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fermeture" ADD CONSTRAINT "Fermeture_saisieParId_fkey" FOREIGN KEY ("saisieParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fermeture" ADD CONSTRAINT "Fermeture_annuleParId_fkey" FOREIGN KEY ("annuleParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prolongation" ADD CONSTRAINT "Prolongation_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prolongation" ADD CONSTRAINT "Prolongation_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prolongation" ADD CONSTRAINT "Prolongation_fermetureId_fkey" FOREIGN KEY ("fermetureId") REFERENCES "Fermeture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────────────────────
-- Contraintes de sécurité (écrites à la main : Prisma ne sait pas les exprimer).
-- Dernière barrière si un code se trompe : la base refuse la donnée incohérente.
-- ─────────────────────────────────────────────────────────────────────────────

-- Formule : prix et durées positifs ; NOMBRE_REPAS a un nombre de repas, DUREE n'en a pas ; au moins un créneau.
ALTER TABLE "Formule" ADD CONSTRAINT "Formule_prix_positif" CHECK ("prixFcfa" >= 0);
ALTER TABLE "Formule" ADD CONSTRAINT "Formule_duree_positive" CHECK ("dureeJours" > 0);
ALTER TABLE "Formule" ADD CONSTRAINT "Formule_max_par_jour_positif" CHECK ("maxParJour" > 0);
ALTER TABLE "Formule" ADD CONSTRAINT "Formule_version_positive" CHECK ("version" > 0);
ALTER TABLE "Formule" ADD CONSTRAINT "Formule_nombre_repas_selon_type" CHECK (
  ("type" = 'NOMBRE_REPAS' AND "nombreRepas" > 0) OR ("type" = 'DUREE' AND "nombreRepas" IS NULL)
);
ALTER TABLE "Formule" ADD CONSTRAINT "Formule_au_moins_un_creneau" CHECK (cardinality("creneaux") > 0);

-- Abonnement : le compteur ne descend jamais sous 0 (règle absolue 3), dates cohérentes, même logique de type.
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_repas_restants_positifs" CHECK ("repasRestants" IS NULL OR "repasRestants" >= 0);
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_dates_coherentes" CHECK ("dateFin" >= "dateDebut");
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_prix_positif" CHECK ("prixFcfa" >= 0);
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_compteur_selon_type" CHECK (
  ("type" = 'NOMBRE_REPAS' AND "nombreRepas" > 0 AND "repasRestants" IS NOT NULL)
  OR ("type" = 'DUREE' AND "nombreRepas" IS NULL AND "repasRestants" IS NULL)
);
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_annulation_complete" CHECK (
  ("statut" = 'ANNULE') = ("annuleLe" IS NOT NULL AND "motifAnnulation" IS NOT NULL)
);

-- Argent : montants strictement positifs, le sens est donné par la nature.
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_montant_positif" CHECK ("montantFcfa" > 0);

-- Correction : jamais nulle, motif obligatoire.
ALTER TABLE "Correction" ADD CONSTRAINT "Correction_variation_non_nulle" CHECK ("variation" <> 0);
ALTER TABLE "Correction" ADD CONSTRAINT "Correction_motif_obligatoire" CHECK (length(trim("motif")) > 0);

-- Fermeture : dates cohérentes, au moins un créneau.
ALTER TABLE "Fermeture" ADD CONSTRAINT "Fermeture_dates_coherentes" CHECK ("dateFin" >= "dateDebut");
ALTER TABLE "Fermeture" ADD CONSTRAINT "Fermeture_au_moins_un_creneau" CHECK (cardinality("creneaux") > 0);

-- Prolongation : la nouvelle fin correspond aux jours ajoutés.
ALTER TABLE "Prolongation" ADD CONSTRAINT "Prolongation_calcul_coherent" CHECK ("nouvelleFin" = "ancienneFin" + "joursAjoutes");

-- Statistiques : jamais négatives, sauf les encaissements nets (un jour de remboursements peut être négatif).
ALTER TABLE "StatJournaliere" ADD CONSTRAINT "StatJournaliere_compteurs_positifs" CHECK ("repas" >= 0 AND "nouveauxAbonnes" >= 0);

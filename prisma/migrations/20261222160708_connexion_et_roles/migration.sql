-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CLIENT', 'SERVEUR', 'CUISINE', 'GERANT');

-- CreateEnum
CREATE TYPE "StatutRestaurant" AS ENUM ('ACTIF', 'SUSPENDU');

-- CreateEnum
CREATE TYPE "OffreSaas" AS ENUM ('STARTER', 'PRO', 'BUSINESS');

-- CreateEnum
CREATE TYPE "CanalConnexion" AS ENUM ('QR_COMPTOIR', 'WHATSAPP', 'SMS');

-- CreateTable
CREATE TABLE "Restaurant" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logoUrl" TEXT,
    "adresse" TEXT,
    "horaires" JSONB,
    "couleurs" JSONB,
    "offre" "OffreSaas" NOT NULL DEFAULT 'STARTER',
    "statut" "StatutRestaurant" NOT NULL DEFAULT 'ACTIF',
    "clerkOrgId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" TEXT NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "telephone" TEXT,
    "telephone2" TEXT,
    "email" TEXT,
    "photoUrl" TEXT,
    "estSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membre" (
    "id" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Membre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JetonConnexion" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "canal" "CanalConnexion" NOT NULL,
    "clerkTokenId" TEXT NOT NULL,
    "creeParId" TEXT,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "utiliseLe" TIMESTAMP(3),
    "annuleLe" TIMESTAMP(3),
    "appareil" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JetonConnexion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalAudit" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT,
    "auteurId" TEXT,
    "action" TEXT NOT NULL,
    "cible" TEXT NOT NULL,
    "avant" JSONB,
    "apres" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Restaurant_slug_key" ON "Restaurant"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Restaurant_clerkOrgId_key" ON "Restaurant"("clerkOrgId");

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_clerkUserId_key" ON "Utilisateur"("clerkUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_telephone_key" ON "Utilisateur"("telephone");

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_telephone2_key" ON "Utilisateur"("telephone2");

-- CreateIndex
CREATE INDEX "Membre_restaurantId_role_idx" ON "Membre"("restaurantId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "Membre_utilisateurId_restaurantId_role_key" ON "Membre"("utilisateurId", "restaurantId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "JetonConnexion_clerkTokenId_key" ON "JetonConnexion"("clerkTokenId");

-- CreateIndex
CREATE INDEX "JetonConnexion_utilisateurId_createdAt_idx" ON "JetonConnexion"("utilisateurId", "createdAt");

-- CreateIndex
CREATE INDEX "JetonConnexion_restaurantId_createdAt_idx" ON "JetonConnexion"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "JournalAudit_restaurantId_createdAt_idx" ON "JournalAudit"("restaurantId", "createdAt");

-- AddForeignKey
ALTER TABLE "Membre" ADD CONSTRAINT "Membre_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membre" ADD CONSTRAINT "Membre_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JetonConnexion" ADD CONSTRAINT "JetonConnexion_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JetonConnexion" ADD CONSTRAINT "JetonConnexion_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JetonConnexion" ADD CONSTRAINT "JetonConnexion_creeParId_fkey" FOREIGN KEY ("creeParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalAudit" ADD CONSTRAINT "JournalAudit_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalAudit" ADD CONSTRAINT "JournalAudit_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

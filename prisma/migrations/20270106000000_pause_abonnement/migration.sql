-- CreateEnum
CREATE TYPE "MotifPause" AS ENUM ('VOYAGE', 'MALADIE', 'AUTRE');

-- DropForeignKey
ALTER TABLE "Prolongation" DROP CONSTRAINT "Prolongation_fermetureId_fkey";

-- AlterTable
ALTER TABLE "Prolongation" ADD COLUMN     "pauseId" TEXT,
ALTER COLUMN "fermetureId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Pause" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "motif" "MotifPause" NOT NULL,
    "creeParId" TEXT NOT NULL,
    "annuleeLe" TIMESTAMP(3),
    "annuleeParId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pause_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Pause_restaurantId_dateFin_idx" ON "Pause"("restaurantId", "dateFin");

-- CreateIndex
CREATE INDEX "Pause_abonnementId_idx" ON "Pause"("abonnementId");

-- CreateIndex
CREATE INDEX "Prolongation_pauseId_idx" ON "Prolongation"("pauseId");

-- AddForeignKey
ALTER TABLE "Pause" ADD CONSTRAINT "Pause_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pause" ADD CONSTRAINT "Pause_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pause" ADD CONSTRAINT "Pause_creeParId_fkey" FOREIGN KEY ("creeParId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pause" ADD CONSTRAINT "Pause_annuleeParId_fkey" FOREIGN KEY ("annuleeParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prolongation" ADD CONSTRAINT "Prolongation_fermetureId_fkey" FOREIGN KEY ("fermetureId") REFERENCES "Fermeture"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prolongation" ADD CONSTRAINT "Prolongation_pauseId_fkey" FOREIGN KEY ("pauseId") REFERENCES "Pause"("id") ON DELETE SET NULL ON UPDATE CASCADE;


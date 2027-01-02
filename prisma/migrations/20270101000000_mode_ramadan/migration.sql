-- CreateEnum
CREATE TYPE "TypePeriode" AS ENUM ('RAMADAN');

-- CreateTable
CREATE TABLE "PeriodeSpeciale" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "type" "TypePeriode" NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "horaires" JSONB NOT NULL,
    "saisieParId" TEXT NOT NULL,
    "annuleeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PeriodeSpeciale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PeriodeSpeciale_restaurantId_dateFin_idx" ON "PeriodeSpeciale"("restaurantId", "dateFin");

-- AddForeignKey
ALTER TABLE "PeriodeSpeciale" ADD CONSTRAINT "PeriodeSpeciale_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeriodeSpeciale" ADD CONSTRAINT "PeriodeSpeciale_saisieParId_fkey" FOREIGN KEY ("saisieParId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Le dernier jour ne vient jamais avant le premier.
ALTER TABLE "PeriodeSpeciale" ADD CONSTRAINT "PeriodeSpeciale_dates" CHECK ("dateFin" >= "dateDebut");

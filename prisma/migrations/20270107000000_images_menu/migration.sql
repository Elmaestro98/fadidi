-- CreateTable
CREATE TABLE "VisuelMenu" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "creneau" "Creneau" NOT NULL,
    "format" TEXT NOT NULL,
    "modele" TEXT NOT NULL,
    "legende" TEXT NOT NULL,
    "imageCle" TEXT NOT NULL,
    "creeParId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisuelMenu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisuelMenu_restaurantId_creeLe_idx" ON "VisuelMenu"("restaurantId", "creeLe");

-- CreateIndex
CREATE UNIQUE INDEX "VisuelMenu_restaurantId_jour_creneau_format_modele_key" ON "VisuelMenu"("restaurantId", "jour", "creneau", "format", "modele");

-- AddForeignKey
ALTER TABLE "VisuelMenu" ADD CONSTRAINT "VisuelMenu_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisuelMenu" ADD CONSTRAINT "VisuelMenu_creeParId_fkey" FOREIGN KEY ("creeParId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


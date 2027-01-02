-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "limitesChoix" JSONB;

-- CreateTable
CREATE TABLE "ChoixPlat" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "menuId" TEXT NOT NULL,
    "platDuMenuId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChoixPlat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChoixPlat_platDuMenuId_idx" ON "ChoixPlat"("platDuMenuId");

-- CreateIndex
CREATE INDEX "ChoixPlat_restaurantId_clientId_idx" ON "ChoixPlat"("restaurantId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "ChoixPlat_menuId_clientId_key" ON "ChoixPlat"("menuId", "clientId");

-- AddForeignKey
ALTER TABLE "ChoixPlat" ADD CONSTRAINT "ChoixPlat_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChoixPlat" ADD CONSTRAINT "ChoixPlat_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChoixPlat" ADD CONSTRAINT "ChoixPlat_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "MenuDuJour"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChoixPlat" ADD CONSTRAINT "ChoixPlat_platDuMenuId_fkey" FOREIGN KEY ("platDuMenuId") REFERENCES "PlatDuMenu"("id") ON DELETE CASCADE ON UPDATE CASCADE;


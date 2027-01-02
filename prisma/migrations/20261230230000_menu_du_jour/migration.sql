-- CreateTable
CREATE TABLE "Plat" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "archiveLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuDuJour" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "creneau" "Creneau" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuDuJour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatDuMenu" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "menuId" TEXT NOT NULL,
    "platId" TEXT NOT NULL,
    "epuise" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PlatDuMenu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Plat_restaurantId_archiveLe_idx" ON "Plat"("restaurantId", "archiveLe");

-- CreateIndex
CREATE UNIQUE INDEX "MenuDuJour_restaurantId_jour_creneau_key" ON "MenuDuJour"("restaurantId", "jour", "creneau");

-- CreateIndex
CREATE INDEX "PlatDuMenu_restaurantId_idx" ON "PlatDuMenu"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "PlatDuMenu_menuId_platId_key" ON "PlatDuMenu"("menuId", "platId");

-- AddForeignKey
ALTER TABLE "Plat" ADD CONSTRAINT "Plat_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuDuJour" ADD CONSTRAINT "MenuDuJour_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatDuMenu" ADD CONSTRAINT "PlatDuMenu_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatDuMenu" ADD CONSTRAINT "PlatDuMenu_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "MenuDuJour"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatDuMenu" ADD CONSTRAINT "PlatDuMenu_platId_fkey" FOREIGN KEY ("platId") REFERENCES "Plat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "contactNom" TEXT,
ADD COLUMN     "contactTelephone" TEXT;

-- CreateTable
CREATE TABLE "NoteRestaurant" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "rappelLe" DATE,
    "regleeLe" TIMESTAMP(3),
    "auteurId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoteRestaurant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "NoteRestaurant_restaurantId_createdAt_idx" ON "NoteRestaurant"("restaurantId", "createdAt");

-- AddForeignKey
ALTER TABLE "NoteRestaurant" ADD CONSTRAINT "NoteRestaurant_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteRestaurant" ADD CONSTRAINT "NoteRestaurant_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


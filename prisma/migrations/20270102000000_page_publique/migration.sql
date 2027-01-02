-- CreateEnum
CREATE TYPE "SourceVisite" AS ENUM ('LIEN', 'IMAGE');

-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "pagePublique" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "whatsapp" TEXT;

-- CreateTable
CREATE TABLE "VisitePage" (
    "restaurantId" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "source" "SourceVisite" NOT NULL,
    "nombre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VisitePage_pkey" PRIMARY KEY ("restaurantId","jour","source")
);

-- AddForeignKey
ALTER TABLE "VisitePage" ADD CONSTRAINT "VisitePage_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Un compteur ne peut pas être négatif.
ALTER TABLE "VisitePage" ADD CONSTRAINT "VisitePage_nombre_positif" CHECK ("nombre" >= 0);

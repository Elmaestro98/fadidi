-- CreateEnum
CREATE TYPE "TypeAlerte" AS ENUM ('BILAN', 'ABONNEMENTS', 'MENU', 'RYTHME');

-- AlterTable
ALTER TABLE "Membre" ADD COLUMN     "alertes" "TypeAlerte"[] DEFAULT ARRAY['ABONNEMENTS', 'MENU', 'RYTHME']::"TypeAlerte"[];


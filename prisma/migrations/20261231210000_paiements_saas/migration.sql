-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "essaiJusquau" DATE;

-- CreateTable
CREATE TABLE "PaiementSaas" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "offre" "OffreSaas" NOT NULL,
    "montantFcfa" INTEGER NOT NULL,
    "moyen" "MoyenPaiement" NOT NULL,
    "reference" TEXT,
    "recuLe" DATE NOT NULL,
    "debut" DATE NOT NULL,
    "fin" DATE NOT NULL,
    "saisiParId" TEXT NOT NULL,
    "annuleLe" TIMESTAMP(3),
    "annuleParId" TEXT,
    "motifAnnulation" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaiementSaas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaiementSaas_restaurantId_fin_idx" ON "PaiementSaas"("restaurantId", "fin");

-- CreateIndex
CREATE INDEX "PaiementSaas_recuLe_idx" ON "PaiementSaas"("recuLe");

-- AddForeignKey
ALTER TABLE "PaiementSaas" ADD CONSTRAINT "PaiementSaas_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaiementSaas" ADD CONSTRAINT "PaiementSaas_saisiParId_fkey" FOREIGN KEY ("saisiParId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaiementSaas" ADD CONSTRAINT "PaiementSaas_annuleParId_fkey" FOREIGN KEY ("annuleParId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Règles que Prisma ne sait pas écrire : montant positif, période dans le bon sens, annulation toujours avec un motif.
ALTER TABLE "PaiementSaas" ADD CONSTRAINT "PaiementSaas_montant_positif" CHECK ("montantFcfa" > 0);
ALTER TABLE "PaiementSaas" ADD CONSTRAINT "PaiementSaas_periode" CHECK ("fin" >= "debut");
ALTER TABLE "PaiementSaas" ADD CONSTRAINT "PaiementSaas_annulation_motivee" CHECK (("annuleLe" IS NOT NULL) = ("motifAnnulation" IS NOT NULL));

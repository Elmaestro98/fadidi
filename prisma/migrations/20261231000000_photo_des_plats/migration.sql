-- Photo du plat : nom du fichier rangé chez Cloudflare R2. Vide sans photo.
ALTER TABLE "Plat" ADD COLUMN "photoCle" TEXT;

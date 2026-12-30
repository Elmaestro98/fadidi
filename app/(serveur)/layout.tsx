import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";
import { GarderPage } from "@/components/pwa/pwa";
import { FileScansProvider } from "./file-scans";

// Espace serveur : rôle SERVEUR ou GERANT du restaurant actif (cahier, section 5.4).
// Téléphone. Chaque écran choisit son fond (scanner en vert nuit, recherche en crème).
export default async function ServeurLayout({ children }: { children: React.ReactNode }) {
  const { utilisateur, restaurant } = await exigerEquipe("serveur");
  // Seuls les textes de cet espace partent dans le téléphone, pas tout le fichier.
  const { rechercheServeur, repasServis, scan, ui } = await getMessages();
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <NextIntlClientProvider messages={{ rechercheServeur, repasServis, scan, ui }}>
        <FileScansProvider utilisateurId={utilisateur.id} restaurantId={restaurant.id}>
          {children}
        </FileScansProvider>
      </NextIntlClientProvider>
      <GarderPage page="/scanner" />
    </div>
  );
}

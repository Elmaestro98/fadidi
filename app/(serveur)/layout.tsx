import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { exigerEquipe } from "@/lib/auth/espaces";

// Espace serveur : rôle SERVEUR ou GERANT du restaurant actif (cahier, section 5.4).
// Téléphone. Chaque écran choisit son fond (scanner en vert nuit, recherche en crème).
export default async function ServeurLayout({ children }: { children: React.ReactNode }) {
  await exigerEquipe("serveur");
  // Seuls les textes de cet espace partent dans le téléphone, pas tout le fichier.
  const { rechercheServeur, repasServis, scan, ui } = await getMessages();
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <NextIntlClientProvider messages={{ rechercheServeur, repasServis, scan, ui }}>{children}</NextIntlClientProvider>
    </div>
  );
}

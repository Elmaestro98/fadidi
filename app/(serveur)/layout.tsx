import { exigerEquipe } from "@/lib/auth/espaces";

// Espace serveur : rôle SERVEUR ou GERANT du restaurant actif (cahier, section 5.4).
// Téléphone. Chaque écran choisit son fond (scanner en vert nuit, recherche en crème).
export default async function ServeurLayout({ children }: { children: React.ReactNode }) {
  await exigerEquipe("serveur");
  return <div className="mx-auto min-h-dvh max-w-md">{children}</div>;
}

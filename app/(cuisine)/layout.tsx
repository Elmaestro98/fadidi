import { exigerEquipe } from "@/lib/auth/espaces";
import { Ambiance } from "@/components/ui/ambiance";

// Espace cuisine (V2) : rôle CUISINE ou GERANT du restaurant actif. Tablette, fond vert nuit.
export default async function CuisineLayout({ children }: { children: React.ReactNode }) {
  await exigerEquipe("cuisine");
  return (
    <Ambiance nom="nuit" className="min-h-dvh">
      {children}
    </Ambiance>
  );
}

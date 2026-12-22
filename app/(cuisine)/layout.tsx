import { exigerEquipe } from "@/lib/auth/espaces";

// Espace cuisine (V2) : rôle CUISINE ou GERANT du restaurant actif. Tablette, fond vert nuit.
export default async function CuisineLayout({ children }: { children: React.ReactNode }) {
  await exigerEquipe("cuisine");
  return <div className="min-h-dvh bg-neutral text-neutral-content">{children}</div>;
}

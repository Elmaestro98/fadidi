// Espace serveur : téléphone. Chaque écran choisit son fond (scanner en vert nuit, recherche en crème).
export default function ServeurLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto min-h-dvh max-w-md">{children}</div>;
}

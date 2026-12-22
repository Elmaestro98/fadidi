import { BarreClient } from "@/components/nav/barre-client";

// Espace client : téléphone, 390 px de référence, fluide jusqu'à 448 px.
export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <main className="px-4 pt-6 pb-28">{children}</main>
      <BarreClient />
    </div>
  );
}
